'use client';

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { EstimateResult } from './types';

function pdfInr(amount: number): string {
  // jsPDF built-in Helvetica lacks the Unicode rupee glyph; use "INR" prefix for crisp rendering.
  return `INR ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(amount)}`;
}

export function exportScenarioPdf(estimate: EstimateResult, shareUrl?: string): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const { input, recommendation, costOptions, elasticity, mixedPlan, breakEven } = estimate;

  // Header band
  doc.setFillColor(26, 75, 245);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 78, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('CloudWise Scenario Report', 40, 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    `ABES Cloud Cost Advisor · Cloud Hackathon 2026 (Problem 2) · Generated ${new Date(
      estimate.generatedAt
    ).toLocaleString('en-IN')}`,
    40,
    56
  );

  let y = 104;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(input.name, 40, y);
  y += 18;

  if (shareUrl) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(`Share URL: ${shareUrl}`, 40, y);
    y += 16;
  }

  // Workload summary table
  autoTable(doc, {
    startY: y,
    theme: 'grid',
    head: [['Workload Parameter', 'Value', 'Constraint', 'Value']],
    body: [
      ['Users', String(input.users), 'OS-Level Control', input.osControlNeeded ? 'Yes' : 'No'],
      ['Storage (GB-month)', `${input.storageGb} GB`, 'On-Campus Residency', input.dataMustStayOnCampus ? 'Yes' : 'No'],
      ['Data Transfer Out', `${input.dataOutGb} GB`, 'Shared Consortium', input.sharedConsortium ? 'Yes' : 'No'],
      [
        'Peak / Avg RPS',
        `${elasticity.iaas.peakRps} / ${elasticity.iaas.avgRps.toFixed(1)} req/s`,
        'Target Utilisation / Delay',
        `${Math.round(estimate.parametersSnapshot.targetUtilisation * 100)}% / ${estimate.parametersSnapshot.scaleUpDelayHours}h`,
      ],
    ],
    headStyles: { fillColor: [30, 41, 59], fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    margin: { left: 40, right: 40 },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 22;

  // Recommendation box
  doc.setFillColor(238, 244, 255);
  doc.setDrawColor(188, 212, 255);
  doc.roundedRect(40, y, 515, 84, 6, 6, 'FD');
  doc.setTextColor(19, 57, 225);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(
    `Recommended: ${recommendation.serviceModel} (${recommendation.serviceRuleId}) + ${recommendation.deploymentModel} Cloud (${recommendation.deploymentRuleId})`,
    52,
    y + 20
  );
  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const serviceLines = doc.splitTextToSize(`Service: ${recommendation.serviceReason}`, 490);
  doc.text(serviceLines, 52, y + 38);
  const depLines = doc.splitTextToSize(`Deployment: ${recommendation.deploymentReason}`, 490);
  doc.text(depLines, 52, y + 60);

  y += 108;

  // Cost breakdown table
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Monthly Cost Comparison (30-Day / 720-Hour Month)', 40, y);

  autoTable(doc, {
    startY: y + 10,
    theme: 'striped',
    head: [['Option', 'Compute', 'Storage', 'Transfer Out', 'Total / Month', 'Tags']],
    body: costOptions.map((opt) => [
      `${opt.name}\n${opt.subtitle}`,
      pdfInr(opt.computeInr),
      pdfInr(opt.storageInr),
      pdfInr(opt.transferInr),
      pdfInr(opt.totalInr),
      [opt.isCheapest ? 'Cheapest' : '', opt.isRecommended ? 'Recommended' : '']
        .filter(Boolean)
        .join(', ') || '-',
    ]),
    headStyles: { fillColor: [26, 75, 245], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    margin: { left: 40, right: 40 },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 22;

  // Elasticity & Bonus summary
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Elasticity Simulator & Bonus Insights', 40, y);

  const iaasSim = elasticity.iaas;
  autoTable(doc, {
    startY: y + 10,
    theme: 'grid',
    head: [['Metric', 'Value']],
    body: [
      ['Selected IaaS Tier', iaasSim.modelLabel],
      ['Peak Instances Needed', `${iaasSim.peakInstances} (Fixed: ${iaasSim.monthlyFixedInstanceHours} inst-hrs/mo vs Scaled: ${iaasSim.monthlyScaledInstanceHours} inst-hrs/mo)`],
      ['Over-Provisioning Waste Eliminated', `${iaasSim.overProvisioningWastePct}%`],
      ['Monthly Money Saved by Scaling', pdfInr(iaasSim.monthlySavingsInr)],
      [
        'SLA Breach Hours (1h scale-up delay)',
        iaasSim.slaBreachHours.length > 0
          ? iaasSim.slaBreachHours.map((h) => `${String(h).padStart(2, '0')}:00`).join(', ')
          : 'None',
      ],
      [
        'Optimal Mixed Plan (Bonus)',
        `${mixedPlan.optimalReservedInstances} Reserved + On-Demand Burst = ${pdfInr(mixedPlan.totalComputeMonthlyInr)}/mo compute`,
      ],
      [
        'On-Premise Break-Even (Bonus)',
        `vs On-Demand IaaS: ${breakEven.breakEvenMonths.vsIaasOnDemand ? `Month ${breakEven.breakEvenMonths.vsIaasOnDemand}` : `>${breakEven.horizonMonths} mo`} | vs Mixed Plan: ${breakEven.breakEvenMonths.vsIaasMixed ? `Month ${breakEven.breakEvenMonths.vsIaasMixed}` : `>${breakEven.horizonMonths} mo`} | vs PaaS: ${breakEven.breakEvenMonths.vsPaas ? `Month ${breakEven.breakEvenMonths.vsPaas}` : `>${breakEven.horizonMonths} mo`}`,
      ],
    ],
    headStyles: { fillColor: [30, 41, 59], fontSize: 9 },
    bodyStyles: { fontSize: 8.5 },
    margin: { left: 40, right: 40 },
  });

  // Footer note
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Note: Simulated report using the fictional ABES Cloud rate card. No real charges apply.',
    40,
    doc.internal.pageSize.getHeight() - 28
  );

  const safeSlug = input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'scenario';
  doc.save(`cloudwise-${safeSlug}-report.pdf`);
}
