'use client';

import { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Copy,
  Download,
  IndianRupee,
  Layers,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import Link from 'next/link';
import { formatInr, formatShortInr } from '@/lib/format';
import { exportScenarioPdf } from '@/lib/pdf-export';
import type { EstimateResult } from '@/lib/types';

type TabKey = 'costs' | 'elasticity' | 'mixed' | 'breakeven';

interface ResultsDashboardProps {
  estimate: EstimateResult;
  onSave?: () => Promise<{ shareUrl: string; id: string } | null>;
  saving?: boolean;
  shareUrl?: string;
  hideSaveButton?: boolean;
}

export function ResultsDashboard({
  estimate,
  onSave,
  saving = false,
  shareUrl,
  hideSaveButton = false,
}: ResultsDashboardProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('costs');
  const [simTarget, setSimTarget] = useState<'iaas' | 'paas'>('iaas');
  const [copiedApi, setCopiedApi] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const { recommendation, costOptions, elasticity, mixedPlan, breakEven, iaasTierComparison } =
    estimate;
  const activeSim = elasticity[simTarget];

  const cheapestOption = useMemo(
    () => costOptions.reduce((best, curr) => (curr.totalInr < best.totalInr ? curr : best)),
    [costOptions]
  );

  const costChartData = useMemo(
    () =>
      costOptions.map((opt) => ({
        name: opt.name.replace(' (Bonus)', '').replace(' Instances', ''),
        Compute: Math.round(opt.computeInr),
        Storage: Math.round(opt.storageInr),
        Transfer: Math.round(opt.transferInr),
        Total: Math.round(opt.totalInr),
      })),
    [costOptions]
  );

  const breakEvenChartData = useMemo(
    () =>
      breakEven.series.filter((p) => p.month === 1 || p.month % 3 === 0 || p.month === breakEven.horizonMonths),
    [breakEven]
  );

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(estimate, null, 2));
      setCopiedApi(true);
      setTimeout(() => setCopiedApi(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleCopyShare = async () => {
    if (!shareUrl) return;
    const fullUrl =
      shareUrl.startsWith('http') || typeof window === 'undefined'
        ? shareUrl
        : `${window.location.origin}${shareUrl}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const tabs: Array<{ key: TabKey; label: string; badge?: string }> = [
    { key: 'costs', label: 'Monthly Costs' },
    {
      key: 'elasticity',
      label: 'Elasticity Simulator',
      badge:
        activeSim.slaBreachHours.length > 0
          ? `${activeSim.slaBreachHours.length} breach${activeSim.slaBreachHours.length > 1 ? 'es' : ''}`
          : '0 breaches',
    },
    { key: 'mixed', label: 'Mixed Plan', badge: 'Bonus' },
    { key: 'breakeven', label: 'Break-Even', badge: 'Bonus' },
  ];

  return (
    <div className="space-y-5">
      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{estimate.input.name}</h2>
          <p className="text-xs text-slate-500">
            30-day billing cycle (720 hrs) · Target util{' '}
            {Math.round(estimate.parametersSnapshot.targetUtilisation * 100)}% · Scale-up delay{' '}
            {estimate.parametersSnapshot.scaleUpDelayHours}h
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!hideSaveButton && onSave && (
            <button onClick={onSave} disabled={saving} className="btn-primary">
              <BookmarkPlus className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save & Share URL'}
            </button>
          )}
          <button
            onClick={() => exportScenarioPdf(estimate, shareUrl)}
            className="btn-secondary"
          >
            <Download className="h-4 w-4" />
            Export PDF
          </button>
          <button onClick={handleCopyJson} className="btn-secondary">
            {copiedApi ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            {copiedApi ? 'Copied JSON' : 'Copy JSON'}
          </button>
        </div>
      </div>

      {/* Share URL Banner */}
      {shareUrl && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span className="font-medium">Shareable URL ready:</span>
            <Link href={shareUrl} className="truncate font-mono text-xs underline hover:text-emerald-700">
              {shareUrl}
            </Link>
          </div>
          <button
            onClick={handleCopyShare}
            className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-emerald-800 border border-emerald-200 hover:bg-emerald-100"
          >
            {copiedShare ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedShare ? 'Copied!' : 'Copy Link'}
          </button>
        </div>
      )}

      {/* Recommendation Card */}
      <div className="card overflow-hidden border-brand-200/80 bg-gradient-to-br from-brand-50/70 via-white to-indigo-50/50">
        <div className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-100/80 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-brand-800">
                <Sparkles className="h-3.5 w-3.5" />
                CloudWise Recommendation
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-xl bg-brand-600 px-3 py-1 text-sm font-bold text-white shadow-sm">
                  {recommendation.serviceModel}
                </span>
                <span className="text-slate-400 font-bold">+</span>
                <span className="rounded-xl bg-indigo-600 px-3 py-1 text-sm font-bold text-white shadow-sm">
                  {recommendation.deploymentModel} Cloud
                </span>
                <span className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-600">
                  Rules {recommendation.serviceRuleId} · {recommendation.deploymentRuleId}
                </span>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
                <span className="font-semibold text-slate-900">Service model:</span>{' '}
                {recommendation.serviceReason}
              </p>
              <p className="text-sm text-slate-700 leading-relaxed">
                <span className="font-semibold text-slate-900">Deployment:</span>{' '}
                {recommendation.deploymentReason}
              </p>
            </div>
            <Link
              href="/how-we-decide"
              className="inline-flex items-center gap-1 rounded-xl border border-brand-200 bg-white px-3 py-2 text-xs font-semibold text-brand-700 transition hover:bg-brand-50"
            >
              See all rules
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Lowest Monthly</span>
            <IndianRupee className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-1.5 text-xl font-bold text-slate-900">
            {formatInr(cheapestOption.totalInr)}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-700 font-medium truncate">
            {cheapestOption.name}
          </p>
        </div>

        <div className="card p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Over-Prov. Waste</span>
            <Layers className="h-4 w-4 text-brand-600" />
          </div>
          <p className="mt-1.5 text-xl font-bold text-slate-900">
            {elasticity.iaas.overProvisioningWastePct.toFixed(1)}%
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Avoided vs fixed {elasticity.iaas.peakInstances} VMs
          </p>
        </div>

        <div className="card p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Scaling Savings/mo</span>
            <TrendingUp className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-1.5 text-xl font-bold text-slate-900">
            {formatInr(elasticity.iaas.monthlySavingsInr)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Scaled vs fixed peak IaaS
          </p>
        </div>

        <div
          className={`card p-4 ${
            elasticity.iaas.slaBreachHours.length > 0
              ? 'border-amber-200 bg-amber-50/40'
              : 'border-emerald-200 bg-emerald-50/30'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-600">
            <span>SLA Breach Hours</span>
            {elasticity.iaas.slaBreachHours.length > 0 ? (
              <AlertTriangle className="h-4 w-4 text-amber-600" />
            ) : (
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
            )}
          </div>
          <p className="mt-1.5 text-xl font-bold text-slate-900">
            {elasticity.iaas.slaBreachHours.length} hr / day
          </p>
          <p className="mt-0.5 text-[11px] text-slate-600">
            Due to 1h scale-up delay
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50/70 px-3 pt-3">
          {tabs.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-2 rounded-t-xl border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
                  active
                    ? 'border-brand-600 bg-white text-brand-700'
                    : 'border-transparent text-slate-600 hover:bg-white/60 hover:text-slate-900'
                }`}
              >
                {tab.label}
                {tab.badge && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      tab.badge.includes('breach') && !tab.badge.startsWith('0')
                        ? 'bg-amber-100 text-amber-800'
                        : tab.badge === 'Bonus'
                        ? 'bg-indigo-100 text-indigo-700'
                        : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="p-5">
          {/* TAB 1: Monthly Cost Comparison */}
          {activeTab === 'costs' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Monthly Cost Breakdown (Compute · Storage · Data Transfer Out)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  30-day month (720 hours) using the fictional ABES Cloud rate card.
                </p>
              </div>

              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={costChartData} margin={{ top: 10, right: 16, left: 6, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                    <YAxis tickFormatter={formatShortInr} tick={{ fontSize: 11, fill: '#475569' }} />
                    <Tooltip
                      formatter={(val: number) => formatInr(val)}
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="Compute" stackId="a" fill="#2f6bff" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="Storage" stackId="a" fill="#14b8a6" />
                    <Bar dataKey="Transfer" stackId="a" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Option</th>
                      <th className="px-4 py-3 font-semibold text-right">Compute</th>
                      <th className="px-4 py-3 font-semibold text-right">Storage</th>
                      <th className="px-4 py-3 font-semibold text-right">Transfer</th>
                      <th className="px-4 py-3 font-semibold text-right">Total / mo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {costOptions.map((opt) => (
                      <tr
                        key={opt.id}
                        className={opt.isCheapest ? 'bg-emerald-50/40' : 'hover:bg-slate-50/60'}
                      >
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-slate-900">{opt.name}</span>
                            {opt.isCheapest && (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                Cheapest
                              </span>
                            )}
                            {opt.isRecommended && (
                              <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-bold text-brand-800">
                                Recommended
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {opt.subtitle} · {opt.unitSummary}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-700">
                          {formatInr(opt.computeInr)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-700">
                          {formatInr(opt.storageInr)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-700">
                          {formatInr(opt.transferInr)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-slate-900">
                          {formatInr(opt.totalInr)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* IaaS VM size comparison */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600 mb-2.5">
                  IaaS VM Tier Comparison (compute only · active tier: {estimate.selectedIaasSize})
                </h4>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {iaasTierComparison.map((tier) => {
                    const selected = tier.size === estimate.selectedIaasSize;
                    return (
                      <div
                        key={tier.size}
                        className={`rounded-xl border p-3 ${
                          selected
                            ? 'border-brand-400 bg-white shadow-sm'
                            : 'border-slate-200 bg-white/70'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-900">
                            {tier.label.split(' (')[0]}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500">
                            {tier.capacityRps} req/s
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          ₹{tier.hourlyRateInr}/hr · Peak {tier.peakInstances} VMs
                        </p>
                        <div className="mt-2 space-y-0.5 text-xs">
                          <div className="flex justify-between">
                            <span className="text-slate-500">On-Demand:</span>
                            <span className="font-mono font-semibold">{formatInr(tier.onDemandComputeInr)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Reserved:</span>
                            <span className="font-mono">{formatInr(tier.reservedComputeInr)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Mixed ({tier.optimalReserved}R):</span>
                            <span className="font-mono text-indigo-700 font-semibold">
                              {formatInr(tier.mixedComputeInr)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Elasticity Simulator */}
          {activeTab === 'elasticity' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    24-Hour Elasticity Simulation ({activeSim.modelLabel})
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Effective capacity per instance:{' '}
                    <span className="font-semibold text-slate-700">
                      {activeSim.effectiveCapacityPerInstanceRps} req/s
                    </span>{' '}
                    ({activeSim.capacityPerInstanceRps} × {Math.round(activeSim.targetUtilisation * 100)}%) ·
                    Scale-up delay: {activeSim.scaleUpDelayHours} hr
                  </p>
                </div>
                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs font-semibold">
                  <button
                    onClick={() => setSimTarget('iaas')}
                    className={`rounded-lg px-3 py-1.5 transition ${
                      simTarget === 'iaas' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    IaaS ({estimate.selectedIaasSize})
                  </button>
                  <button
                    onClick={() => setSimTarget('paas')}
                    className={`rounded-lg px-3 py-1.5 transition ${
                      simTarget === 'paas' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    PaaS (150 req/s)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] font-medium text-slate-500">Fixed Peak Provisioning</p>
                  <p className="mt-1 text-base font-bold text-slate-900">
                    {activeSim.peakInstances} inst · {formatInr(activeSim.monthlyFixedComputeInr)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] font-medium text-slate-500">Elastic Scaled Cost</p>
                  <p className="mt-1 text-base font-bold text-brand-700">
                    {formatInr(activeSim.monthlyScaledComputeInr)}/mo
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
                  <p className="text-[11px] font-medium text-emerald-700">Waste Eliminated</p>
                  <p className="mt-1 text-base font-bold text-emerald-800">
                    {activeSim.overProvisioningWastePct.toFixed(1)}% ({formatInr(activeSim.monthlySavingsInr)})
                  </p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
                  <p className="text-[11px] font-medium text-amber-800">SLA Breach Hours</p>
                  <p className="mt-1 text-base font-bold text-amber-900">
                    {activeSim.slaBreachHours.length === 0
                      ? 'None'
                      : `${activeSim.slaBreachHours.length} hrs`}
                  </p>
                </div>
              </div>

              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={activeSim.hourly}
                    margin={{ top: 12, right: 16, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="hourLabel" tick={{ fontSize: 10, fill: '#475569' }} />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#475569' }}
                      label={{
                        value: 'Instances',
                        angle: -90,
                        position: 'insideLeft',
                        style: { fontSize: 11, fill: '#64748b' },
                      }}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #e2e8f0',
                        fontSize: '12px',
                      }}
                      formatter={(value: number, name: string) => [value, name]}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Area
                      type="stepAfter"
                      dataKey="fixedInstances"
                      name="Fixed Peak Provisioning"
                      fill="#fee2e2"
                      stroke="#ef4444"
                      strokeDasharray="5 5"
                      fillOpacity={0.35}
                    />
                    <Line
                      type="stepAfter"
                      dataKey="neededInstances"
                      name="Needed Instances"
                      stroke="#2563eb"
                      strokeWidth={2.5}
                      dot={false}
                    />
                    <Line
                      type="stepAfter"
                      dataKey="activeInstances"
                      name="Active (after 1h delay)"
                      stroke="#f59e0b"
                      strokeWidth={2}
                      dot={false}
                    />
                    {activeSim.hourly
                      .filter((p) => p.isSlaBreach)
                      .map((p) => (
                        <ReferenceDot
                          key={p.hour}
                          x={p.hourLabel}
                          y={p.activeInstances}
                          r={5}
                          fill="#dc2626"
                          stroke="#ffffff"
                          strokeWidth={1.5}
                        />
                      ))}
                  </ComposedChart>
                </ResponsiveContainer>
              </div>

              {activeSim.slaBreachHours.length > 0 && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                  <div>
                    <span className="font-bold">SLA breaches caused by 1-hour scale-up delay:</span>{' '}
                    Hours{' '}
                    <span className="font-mono font-semibold">
                      {activeSim.slaBreachHours
                        .map((h) => `${String(h).padStart(2, '0')}:00`)
                        .join(', ')}
                    </span>
                    . New instances triggered during those hours only start serving traffic at the
                    next hour. Use predictive pre-warming or a reserved buffer to eliminate them.
                  </div>
                </div>
              )}

              <div className="max-h-72 overflow-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-[11px] uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Hour</th>
                      <th className="px-3 py-2 text-right">Traffic (req/s)</th>
                      <th className="px-3 py-2 text-right">Needed</th>
                      <th className="px-3 py-2 text-right">Active (1h lag)</th>
                      <th className="px-3 py-2 text-right">Fixed Peak</th>
                      <th className="px-3 py-2 text-right">Effective Cap</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeSim.hourly.map((h) => (
                      <tr
                        key={h.hour}
                        className={h.isSlaBreach ? 'bg-red-50/70' : 'hover:bg-slate-50/60'}
                      >
                        <td className="px-3 py-1.5 font-mono font-medium">{h.hourLabel}</td>
                        <td className="px-3 py-1.5 text-right font-mono">{h.rps}</td>
                        <td className="px-3 py-1.5 text-right font-mono font-semibold text-brand-700">
                          {h.neededInstances}
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono">{h.activeInstances}</td>
                        <td className="px-3 py-1.5 text-right font-mono text-slate-500">
                          {h.fixedInstances}
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono">
                          {h.effectiveCapacityRps} req/s
                        </td>
                        <td className="px-3 py-1.5">
                          {h.isSlaBreach ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                              <Activity className="h-3 w-3" />
                              SLA Breach (-{h.deficitInstances} inst)
                            </span>
                          ) : (
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                              Healthy
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: Mixed Plan Optimizer (Bonus) */}
          {activeTab === 'mixed' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Mixed Plan Optimizer — Reserved Base + On-Demand Burst
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Automatically sweeps every reserved count from 0 to {mixedPlan.peakInstances} on{' '}
                  {mixedPlan.iaasLabel} to find the cheapest hybrid capacity mix.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3">
                  <p className="text-[11px] font-medium text-indigo-700">Optimal Reserved Base</p>
                  <p className="mt-1 text-lg font-bold text-indigo-900">
                    {mixedPlan.optimalReservedInstances} / {mixedPlan.peakInstances} VMs
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] font-medium text-slate-500">Mixed Compute / mo</p>
                  <p className="mt-1 text-lg font-bold text-slate-900">
                    {formatInr(mixedPlan.totalComputeMonthlyInr)}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
                  <p className="text-[11px] font-medium text-emerald-700">Saved vs On-Demand</p>
                  <p className="mt-1 text-lg font-bold text-emerald-800">
                    {formatInr(mixedPlan.savingsVsOnDemandInr)}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
                  <p className="text-[11px] font-medium text-emerald-700">Saved vs All Reserved</p>
                  <p className="mt-1 text-lg font-bold text-emerald-800">
                    {formatInr(mixedPlan.savingsVsReservedInr)}
                  </p>
                </div>
              </div>

              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={mixedPlan.sweep}
                    margin={{ top: 12, right: 16, left: 8, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="reservedInstances"
                      tick={{ fontSize: 11, fill: '#475569' }}
                      label={{
                        value: 'Reserved Base Instances',
                        position: 'insideBottom',
                        offset: -4,
                        style: { fontSize: 11, fill: '#64748b' },
                      }}
                    />
                    <YAxis tickFormatter={formatShortInr} tick={{ fontSize: 11, fill: '#475569' }} />
                    <Tooltip
                      formatter={(val: number) => formatInr(val)}
                      labelFormatter={(v) => `${v} reserved VM(s)`}
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar
                      dataKey="reservedMonthlyInr"
                      name="Reserved Base Cost"
                      stackId="m"
                      fill="#4f46e5"
                    />
                    <Bar
                      dataKey="onDemandBurstMonthlyInr"
                      name="On-Demand Burst Cost"
                      stackId="m"
                      fill="#38bdf8"
                      radius={[4, 4, 0, 0]}
                    />
                    <Line
                      type="monotone"
                      dataKey="totalComputeMonthlyInr"
                      name="Total Compute Cost"
                      stroke="#0f172a"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                    <ReferenceLine
                      x={mixedPlan.optimalReservedInstances}
                      stroke="#10b981"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      label={{
                        value: 'Optimal',
                        position: 'top',
                        fill: '#059669',
                        fontSize: 11,
                        fontWeight: 700,
                      }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* TAB 4: Break-Even Analysis (Bonus) */}
          {activeTab === 'breakeven' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  On-Premise vs Cloud Break-Even Analysis (60 Months)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  On-premise requires {breakEven.serversNeeded} server(s) (= VM Large, 400 req/s):{' '}
                  {formatInr(breakEven.upfrontCapexInr)} upfront capex +{' '}
                  {formatInr(breakEven.monthlyOpexInr)}/month power &amp; upkeep.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {[
                  { label: 'vs On-Demand IaaS', val: breakEven.breakEvenMonths.vsIaasOnDemand },
                  { label: 'vs Reserved IaaS', val: breakEven.breakEvenMonths.vsIaasReserved },
                  { label: 'vs Mixed Plan', val: breakEven.breakEvenMonths.vsIaasMixed },
                  { label: 'vs PaaS', val: breakEven.breakEvenMonths.vsPaas },
                  { label: 'vs SaaS', val: breakEven.breakEvenMonths.vsSaas },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-[11px] font-medium text-slate-500">{item.label}</p>
                    <p className="mt-1 text-base font-bold text-slate-900">
                      {item.val ? `Month ${item.val}` : `>${breakEven.horizonMonths} mo`}
                    </p>
                  </div>
                ))}
              </div>

              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={breakEvenChartData}
                    margin={{ top: 10, right: 16, left: 8, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="month"
                      tickFormatter={(m) => `M${m}`}
                      tick={{ fontSize: 11, fill: '#475569' }}
                    />
                    <YAxis tickFormatter={formatShortInr} tick={{ fontSize: 11, fill: '#475569' }} />
                    <Tooltip
                      formatter={(val: number) => formatInr(val)}
                      labelFormatter={(m) => `Month ${m}`}
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11.5px' }} />
                    <Line
                      type="monotone"
                      dataKey="onPremiseCumulativeInr"
                      name="On-Premise (CapEx + OpEx)"
                      stroke="#0f172a"
                      strokeWidth={3}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="iaasOnDemandCumulativeInr"
                      name="On-Demand IaaS"
                      stroke="#2563eb"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="iaasMixedCumulativeInr"
                      name="Mixed Plan"
                      stroke="#10b981"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="paasCumulativeInr"
                      name="PaaS"
                      stroke="#f59e0b"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="saasCumulativeInr"
                      name="SaaS"
                      stroke="#a855f7"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
