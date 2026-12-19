import {
  ABES_CLOUD_RATE_CARD,
  SYSTEM_PARAMETERS,
  type IaasSizeKey,
} from '../config/cloudwise.config';
import { recommendArchitecture } from './recommender';
import type {
  BreakEvenPoint,
  BreakEvenResult,
  CostOptionBreakdown,
  ElasticitySimulationResult,
  EstimateResult,
  HourlyElasticityPoint,
  MixedPlanPoint,
  MixedPlanResult,
  WorkloadInput,
} from './types';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Required formula from Problem 2 Page 1:
 *   instances needed in an hour = ceiling(requests per second ÷ (instance capacity × target utilisation)),
 *   never below the minimum.
 */
export function calculateNeededInstances(
  rps: number,
  capacityRps: number,
  targetUtilisation: number = SYSTEM_PARAMETERS.targetUtilisation,
  minInstances: number = SYSTEM_PARAMETERS.minInstances
): number {
  if (rps <= 0) return minInstances;
  const effectiveCap = capacityRps * targetUtilisation;
  return Math.max(minInstances, Math.ceil(rps / effectiveCap));
}

/**
 * Simulates hourly elastic auto-scaling over a repeating 24-hour curve with a scale-up delay.
 *
 * Delay semantics (1-hour scale-up delay):
 *   A scale-up triggered at hour `h` only starts serving traffic at hour `(h + delay) % 24`.
 *   Therefore, in steady state, the capacity ready to serve traffic at hour `h` is driven by
 *   the demand observed `scaleUpDelayHours` earlier. If `needed[h] > ready[h]`, hour `h` is
 *   flagged as an SLA breach caused by scale-up delay.
 */
export function simulateElasticity(
  trafficCurve: number[],
  capacityRps: number,
  hourlyRateInr: number,
  modelLabel: string
): ElasticitySimulationResult {
  const targetUtil = SYSTEM_PARAMETERS.targetUtilisation;
  const minInstances = SYSTEM_PARAMETERS.minInstances;
  const delay = SYSTEM_PARAMETERS.scaleUpDelayHours;
  const days = SYSTEM_PARAMETERS.daysPerMonth;
  const effectiveCapacityPerInstance = capacityRps * targetUtil;

  const needed = trafficCurve.map((rps) =>
    calculateNeededInstances(rps, capacityRps, targetUtil, minInstances)
  );
  const peakInstances = Math.max(...needed, minInstances);
  const peakRps = Math.max(...trafficCurve, 0);
  const minRps = Math.min(...trafficCurve, 0);
  const avgRps = trafficCurve.reduce((acc, v) => acc + v, 0) / trafficCurve.length;

  const hourly: HourlyElasticityPoint[] = [];
  const slaBreachHours: number[] = [];
  let totalDeficitRpsHours = 0;
  let dailyScaledInstanceHours = 0;

  for (let h = 0; h < 24; h++) {
    const rps = trafficCurve[h] ?? 0;
    const neededInstances = needed[h];

    // Steady-state capacity ready at hour h given the scale-up delay
    // Scaling down happens immediately, while scaling up takes `delay` hour(s).
    const delayedIdx = (h - delay + 24) % 24;
    const activeInstances =
      delay <= 0 ? neededInstances : Math.min(neededInstances, needed[delayedIdx]);

    const effectiveCapacityRps = round2(activeInstances * effectiveCapacityPerInstance);
    const rawCapacityRps = round2(activeInstances * capacityRps);
    const isSlaBreach = activeInstances < neededInstances;
    const deficitInstances = Math.max(0, neededInstances - activeInstances);
    const deficitRps = isSlaBreach ? round2(Math.max(0, rps - effectiveCapacityRps)) : 0;

    if (isSlaBreach) {
      slaBreachHours.push(h);
      totalDeficitRpsHours += deficitRps;
    }

    dailyScaledInstanceHours += neededInstances;

    hourly.push({
      hour: h,
      hourLabel: `${String(h).padStart(2, '0')}:00`,
      rps: round2(rps),
      neededInstances,
      activeInstances,
      fixedInstances: peakInstances,
      effectiveCapacityRps,
      rawCapacityRps,
      isSlaBreach,
      deficitInstances,
      deficitRps,
      hourlyScaledCostInr: round2(neededInstances * hourlyRateInr),
      hourlyFixedCostInr: round2(peakInstances * hourlyRateInr),
    });
  }

  const dailyFixedInstanceHours = peakInstances * 24;
  const monthlyScaledInstanceHours = dailyScaledInstanceHours * days;
  const monthlyFixedInstanceHours = dailyFixedInstanceHours * days;

  const overProvisioningWastePct =
    dailyFixedInstanceHours > 0
      ? round2(((dailyFixedInstanceHours - dailyScaledInstanceHours) / dailyFixedInstanceHours) * 100)
      : 0;

  const monthlyScaledComputeInr = round2(monthlyScaledInstanceHours * hourlyRateInr);
  const monthlyFixedComputeInr = round2(monthlyFixedInstanceHours * hourlyRateInr);
  const monthlySavingsInr = round2(monthlyFixedComputeInr - monthlyScaledComputeInr);

  return {
    modelLabel,
    capacityPerInstanceRps: capacityRps,
    effectiveCapacityPerInstanceRps: round2(effectiveCapacityPerInstance),
    hourlyRateInr,
    targetUtilisation: targetUtil,
    minInstances,
    scaleUpDelayHours: delay,
    hourly,
    peakRps: round2(peakRps),
    avgRps: round2(avgRps),
    minRps: round2(minRps),
    peakInstances,
    dailyScaledInstanceHours,
    dailyFixedInstanceHours,
    monthlyScaledInstanceHours,
    monthlyFixedInstanceHours,
    overProvisioningWastePct,
    monthlyScaledComputeInr,
    monthlyFixedComputeInr,
    monthlySavingsInr,
    slaBreachHours,
    totalDeficitRpsHours: round2(totalDeficitRpsHours),
  };
}

/**
 * Bonus feature: Mixed Plan Optimizer.
 * Sweeps r = 0..peakInstances reserved instances for the base load + on-demand burst for peaks,
 * returning the cheapest combination and the full sweep curve.
 */
export function optimizeMixedPlan(
  trafficCurve: number[],
  iaasSize: IaasSizeKey,
  storageInr: number,
  transferInr: number
): MixedPlanResult {
  const tier = ABES_CLOUD_RATE_CARD.iaas[iaasSize];
  const needed = trafficCurve.map((rps) => calculateNeededInstances(rps, tier.capacityRps));
  const peakInstances = Math.max(...needed, SYSTEM_PARAMETERS.minInstances);
  const hoursPerMonth = SYSTEM_PARAMETERS.hoursPerMonth;
  const days = SYSTEM_PARAMETERS.daysPerMonth;
  const reservedRate = tier.hourlyRateInr * ABES_CLOUD_RATE_CARD.reservedMultiplier;

  const sweep: MixedPlanPoint[] = [];
  let best: MixedPlanPoint | null = null;

  for (let r = 0; r <= peakInstances; r++) {
    const reservedMonthlyInr = round2(r * hoursPerMonth * reservedRate);
    const dailyBurstInstanceHours = needed.reduce((acc, n) => acc + Math.max(0, n - r), 0);
    const onDemandBurstMonthlyInr = round2(dailyBurstInstanceHours * days * tier.hourlyRateInr);
    const totalComputeMonthlyInr = round2(reservedMonthlyInr + onDemandBurstMonthlyInr);

    const point: MixedPlanPoint = {
      reservedInstances: r,
      reservedMonthlyInr,
      onDemandBurstMonthlyInr,
      totalComputeMonthlyInr,
      totalWithStorageTransferInr: round2(totalComputeMonthlyInr + storageInr + transferInr),
    };
    sweep.push(point);

    if (!best || point.totalComputeMonthlyInr < best.totalComputeMonthlyInr) {
      best = point;
    }
  }

  const optimal = best!;
  const allOnDemand = sweep[0].totalComputeMonthlyInr;
  const allReserved = sweep[sweep.length - 1].totalComputeMonthlyInr;
  const fixedOnDemand = round2(peakInstances * hoursPerMonth * tier.hourlyRateInr);

  return {
    iaasSize,
    iaasLabel: `${tier.label} (${tier.vcpu} vCPU, ${tier.ramGb} GB)`,
    optimalReservedInstances: optimal.reservedInstances,
    peakInstances,
    reservedMonthlyInr: optimal.reservedMonthlyInr,
    onDemandBurstMonthlyInr: optimal.onDemandBurstMonthlyInr,
    totalComputeMonthlyInr: optimal.totalComputeMonthlyInr,
    savingsVsOnDemandInr: round2(allOnDemand - optimal.totalComputeMonthlyInr),
    savingsVsReservedInr: round2(allReserved - optimal.totalComputeMonthlyInr),
    savingsVsFixedInr: round2(fixedOnDemand - optimal.totalComputeMonthlyInr),
    sweep,
  };
}

/**
 * Bonus feature: Break-even chart comparing cumulative cash outlay of On-Premise
 * (upfront capex + monthly power & upkeep) against cumulative cloud monthly bills.
 */
export function calculateBreakEven(
  serversNeeded: number,
  monthlyTotals: {
    iaasOnDemand: number;
    iaasReserved: number;
    iaasMixed: number;
    paas: number;
    saas: number;
  }
): BreakEvenResult {
  const horizon = SYSTEM_PARAMETERS.breakEvenHorizonMonths;
  const upfrontCapexInr = serversNeeded * ABES_CLOUD_RATE_CARD.onPremise.upfrontCostInr;
  const monthlyOpexInr = serversNeeded * ABES_CLOUD_RATE_CARD.onPremise.monthlyPowerAndUpkeepInr;

  const series: BreakEvenPoint[] = [];
  const findFirst = (onPrem: number, cloud: number, curr: number | null, month: number) =>
    curr === null && onPrem <= cloud ? month : curr;

  let vsIaasOnDemand: number | null = null;
  let vsIaasReserved: number | null = null;
  let vsIaasMixed: number | null = null;
  let vsPaas: number | null = null;
  let vsSaas: number | null = null;

  for (let m = 1; m <= horizon; m++) {
    const onPrem = round2(upfrontCapexInr + monthlyOpexInr * m);
    const iaasOD = round2(monthlyTotals.iaasOnDemand * m);
    const iaasRes = round2(monthlyTotals.iaasReserved * m);
    const iaasMix = round2(monthlyTotals.iaasMixed * m);
    const paas = round2(monthlyTotals.paas * m);
    const saas = round2(monthlyTotals.saas * m);

    vsIaasOnDemand = findFirst(onPrem, iaasOD, vsIaasOnDemand, m);
    vsIaasReserved = findFirst(onPrem, iaasRes, vsIaasReserved, m);
    vsIaasMixed = findFirst(onPrem, iaasMix, vsIaasMixed, m);
    vsPaas = findFirst(onPrem, paas, vsPaas, m);
    vsSaas = findFirst(onPrem, saas, vsSaas, m);

    series.push({
      month: m,
      onPremiseCumulativeInr: onPrem,
      iaasOnDemandCumulativeInr: iaasOD,
      iaasReservedCumulativeInr: iaasRes,
      iaasMixedCumulativeInr: iaasMix,
      paasCumulativeInr: paas,
      saasCumulativeInr: saas,
    });
  }

  return {
    serversNeeded,
    upfrontCapexInr,
    monthlyOpexInr,
    breakEvenMonths: {
      vsIaasOnDemand,
      vsIaasReserved,
      vsIaasMixed,
      vsPaas,
      vsSaas,
    },
    horizonMonths: horizon,
    series,
  };
}

/**
 * Full CloudWise estimation pipeline: computes all IaaS sizes, PaaS, SaaS, On-Premise,
 * elasticity simulations, mixed plan optimizer, break-even curve, and recommendation.
 */
export function estimateWorkload(input: WorkloadInput): EstimateResult {
  const storageInr = round2(input.storageGb * ABES_CLOUD_RATE_CARD.storagePerGbMonthInr);
  const transferInr = round2(input.dataOutGb * ABES_CLOUD_RATE_CARD.dataTransferOutPerGbInr);
  const hoursPerMonth = SYSTEM_PARAMETERS.hoursPerMonth;

  // Compare all 3 IaaS VM sizes so user can inspect or let "auto" pick cheapest on-demand
  const iaasSizes: IaasSizeKey[] = ['small', 'medium', 'large'];
  const iaasTierComparison = iaasSizes.map((size) => {
    const tier = ABES_CLOUD_RATE_CARD.iaas[size];
    const sim = simulateElasticity(
      input.trafficCurve,
      tier.capacityRps,
      tier.hourlyRateInr,
      tier.label
    );
    const reservedCompute = round2(
      sim.peakInstances *
        hoursPerMonth *
        tier.hourlyRateInr *
        ABES_CLOUD_RATE_CARD.reservedMultiplier
    );
    const mixed = optimizeMixedPlan(input.trafficCurve, size, storageInr, transferInr);
    return {
      size,
      label: `${tier.label} (${tier.vcpu} vCPU, ${tier.ramGb} GB)`,
      capacityRps: tier.capacityRps,
      hourlyRateInr: tier.hourlyRateInr,
      peakInstances: sim.peakInstances,
      onDemandComputeInr: sim.monthlyScaledComputeInr,
      reservedComputeInr: reservedCompute,
      mixedComputeInr: mixed.totalComputeMonthlyInr,
      optimalReserved: mixed.optimalReservedInstances,
    };
  });

  const selectedIaasSize: IaasSizeKey =
    input.preferredIaasSize === 'auto'
      ? iaasTierComparison.reduce((best, curr) =>
          curr.onDemandComputeInr < best.onDemandComputeInr ? curr : best
        ).size
      : input.preferredIaasSize;

  const selectedTier = ABES_CLOUD_RATE_CARD.iaas[selectedIaasSize];
  const iaasElasticity = simulateElasticity(
    input.trafficCurve,
    selectedTier.capacityRps,
    selectedTier.hourlyRateInr,
    `${selectedTier.label} (${selectedTier.vcpu} vCPU, ${selectedTier.ramGb} GB)`
  );

  const paasElasticity = simulateElasticity(
    input.trafficCurve,
    ABES_CLOUD_RATE_CARD.paas.capacityRps,
    ABES_CLOUD_RATE_CARD.paas.hourlyRateInr,
    ABES_CLOUD_RATE_CARD.paas.label
  );

  const mixedPlan = optimizeMixedPlan(input.trafficCurve, selectedIaasSize, storageInr, transferInr);

  // Reserved IaaS: 40% off, charged for all 720 hours of the month for peak capacity
  const reservedRate = selectedTier.hourlyRateInr * ABES_CLOUD_RATE_CARD.reservedMultiplier;
  const reservedComputeInr = round2(iaasElasticity.peakInstances * hoursPerMonth * reservedRate);

  // SaaS: ₹150 per user per month, unlimited traffic
  const saasComputeInr = round2(input.users * ABES_CLOUD_RATE_CARD.saas.perUserMonthlyInr);

  // On-premise (= VM Large, 400 req/s): ₹2,40,000 amortized over 36 mo + ₹3,000/mo power & upkeep
  const peakRps = Math.max(...input.trafficCurve, 0);
  const onPremServers = calculateNeededInstances(
    peakRps,
    ABES_CLOUD_RATE_CARD.onPremise.capacityRps
  );
  const onPremAmortizedPerServer =
    ABES_CLOUD_RATE_CARD.onPremise.upfrontCostInr /
    ABES_CLOUD_RATE_CARD.onPremise.amortizationMonths;
  const onPremComputeInr = round2(
    onPremServers *
      (onPremAmortizedPerServer + ABES_CLOUD_RATE_CARD.onPremise.monthlyPowerAndUpkeepInr)
  );

  const costOptions: CostOptionBreakdown[] = [
    {
      id: 'iaas-on-demand',
      name: 'On-Demand IaaS',
      subtitle: `${selectedTier.label} · Scaled`,
      category: 'IaaS',
      computeInr: iaasElasticity.monthlyScaledComputeInr,
      storageInr,
      transferInr,
      totalInr: round2(iaasElasticity.monthlyScaledComputeInr + storageInr + transferInr),
      unitSummary: `${iaasElasticity.monthlyScaledInstanceHours.toLocaleString('en-IN')} inst-hrs @ ₹${selectedTier.hourlyRateInr}/hr`,
      notes: 'Elastic pay-as-you-go VMs scaled hourly to match target 70% utilisation.',
    },
    {
      id: 'iaas-reserved',
      name: 'Reserved IaaS',
      subtitle: `${selectedTier.label} · 40% Off (720h)`,
      category: 'IaaS',
      computeInr: reservedComputeInr,
      storageInr,
      transferInr,
      totalInr: round2(reservedComputeInr + storageInr + transferInr),
      unitSummary: `${iaasElasticity.peakInstances} × 720h @ ₹${round2(reservedRate)}/hr`,
      notes: '40% discount billed for all 720 hours/month sized to peak load (no burst risk).',
    },
    {
      id: 'iaas-mixed',
      name: 'Mixed Plan (Bonus)',
      subtitle: `${mixedPlan.optimalReservedInstances} Reserved + Burst On-Demand`,
      category: 'IaaS',
      computeInr: mixedPlan.totalComputeMonthlyInr,
      storageInr,
      transferInr,
      totalInr: round2(mixedPlan.totalComputeMonthlyInr + storageInr + transferInr),
      unitSummary: `₹${mixedPlan.reservedMonthlyInr.toLocaleString('en-IN')} base + ₹${mixedPlan.onDemandBurstMonthlyInr.toLocaleString('en-IN')} burst`,
      notes: 'Auto-optimized blend: reserved VMs cover base load, on-demand covers peaks.',
    },
    {
      id: 'paas',
      name: 'PaaS App Instances',
      subtitle: '150 req/s each · Managed',
      category: 'PaaS',
      computeInr: paasElasticity.monthlyScaledComputeInr,
      storageInr,
      transferInr,
      totalInr: round2(paasElasticity.monthlyScaledComputeInr + storageInr + transferInr),
      unitSummary: `${paasElasticity.monthlyScaledInstanceHours.toLocaleString('en-IN')} inst-hrs @ ₹${ABES_CLOUD_RATE_CARD.paas.hourlyRateInr}/hr`,
      notes: 'Scales one managed instance at a time; zero OS patching overhead.',
    },
    {
      id: 'saas',
      name: 'SaaS Subscription',
      subtitle: '₹150 / user / month',
      category: 'SaaS',
      computeInr: saasComputeInr,
      storageInr: 0,
      transferInr: 0,
      totalInr: saasComputeInr,
      unitSummary: `${input.users.toLocaleString('en-IN')} users × ₹150/mo`,
      notes: 'Unlimited request capacity; storage & outbound data transfer bundled in subscription.',
    },
    {
      id: 'on-premise',
      name: 'On-Premise Server',
      subtitle: `${onPremServers} × Server (= VM Large)`,
      category: 'On-Premise',
      computeInr: onPremComputeInr,
      storageInr: 0,
      transferInr: 0,
      totalInr: onPremComputeInr,
      unitSummary: `${onPremServers} × (₹6,667 capex/mo + ₹3,000 upkeep)`,
      notes: '₹2,40,000 amortized over 36 mo + ₹3,000/mo power & upkeep per server; local disk & campus LAN.',
    },
  ];

  // Mark cheapest option and recommended option
  const cheapest = costOptions.reduce((best, curr) =>
    curr.totalInr < best.totalInr ? curr : best
  );
  const recommendation = recommendArchitecture(input, costOptions);

  for (const opt of costOptions) {
    if (opt.id === cheapest.id) opt.isCheapest = true;
    if (opt.category === recommendation.serviceModel) {
      if (recommendation.serviceModel === 'IaaS' && opt.id === 'iaas-mixed') {
        opt.isRecommended = true;
      } else if (recommendation.serviceModel === 'PaaS' && opt.id === 'paas') {
        opt.isRecommended = true;
      } else if (recommendation.serviceModel === 'SaaS' && opt.id === 'saas') {
        opt.isRecommended = true;
      }
    }
  }

  const breakEven = calculateBreakEven(onPremServers, {
    iaasOnDemand: costOptions.find((o) => o.id === 'iaas-on-demand')!.totalInr,
    iaasReserved: costOptions.find((o) => o.id === 'iaas-reserved')!.totalInr,
    iaasMixed: costOptions.find((o) => o.id === 'iaas-mixed')!.totalInr,
    paas: costOptions.find((o) => o.id === 'paas')!.totalInr,
    saas: costOptions.find((o) => o.id === 'saas')!.totalInr,
  });

  return {
    input,
    selectedIaasSize,
    iaasTierComparison,
    costOptions,
    elasticity: {
      iaas: iaasElasticity,
      paas: paasElasticity,
    },
    mixedPlan,
    breakEven,
    recommendation,
    parametersSnapshot: {
      targetUtilisation: SYSTEM_PARAMETERS.targetUtilisation,
      minInstances: SYSTEM_PARAMETERS.minInstances,
      scaleUpDelayHours: SYSTEM_PARAMETERS.scaleUpDelayHours,
      hoursPerMonth: SYSTEM_PARAMETERS.hoursPerMonth,
      reservedDiscountRate: ABES_CLOUD_RATE_CARD.reservedDiscountRate,
    },
    generatedAt: new Date().toISOString(),
  };
}
