import type {
  CostOptionBreakdown,
  DecisionRule,
  DeploymentModel,
  RecommendationResult,
  ServiceModel,
  WorkloadInput,
} from './types';

/**
 * Single source of truth for recommendation rules.
 * Both the recommendation engine and the "/how-we-decide" page read from this array.
 */
export const DECISION_RULES: DecisionRule[] = [
  // Service Model rules (evaluated top-to-bottom, first match wins)
  {
    id: 'SM-1',
    category: 'service',
    priority: 1,
    condition: 'OS-level control needed = true',
    outcome: 'IaaS',
    rationale:
      'Custom OS packages, kernel modules, root SSH access, or legacy runtimes require virtual machines where you control the guest operating system.',
  },
  {
    id: 'SM-2',
    category: 'service',
    priority: 2,
    condition: 'Data must stay on campus = true',
    outcome: 'IaaS',
    rationale:
      'Strict campus residency requires self-hosted virtual machines or servers on internal infrastructure, since third-party SaaS keeps data on vendor-managed clouds.',
  },
  {
    id: 'SM-3',
    category: 'service',
    priority: 3,
    condition: 'SaaS is the cheapest cloud option (or ≤ 1.15× PaaS for ≤ 150 users with low peak RPS ≤ 60)',
    outcome: 'SaaS',
    rationale:
      'When headcount is modest and no custom runtime is required, per-user SaaS removes DevOps, patching, and scaling overhead at the lowest total cost of ownership.',
  },
  {
    id: 'SM-4',
    category: 'service',
    priority: 4,
    condition: 'Default for custom apps without OS-control requirement (especially bursty traffic, peak/avg ≥ 1.8×)',
    outcome: 'PaaS',
    rationale:
      'PaaS lets a small startup or student team deploy application code directly while automatic horizontal scaling handles traffic peaks without managing OS patches.',
  },

  // Deployment Model rules (evaluated top-to-bottom, first match wins)
  {
    id: 'DM-1',
    category: 'deployment',
    priority: 1,
    condition: 'Data must stay on campus = true AND (peak/avg traffic ratio ≥ 2.5× OR data-out ≥ 500 GB/month)',
    outcome: 'Hybrid',
    rationale:
      'Sensitive core records remain inside the private campus data centre while public cloud absorbs elastic traffic spikes or heavy external egress.',
  },
  {
    id: 'DM-2',
    category: 'deployment',
    priority: 2,
    condition: 'Data must stay on campus = true',
    outcome: 'Private',
    rationale:
      'Campus compliance or data-sovereignty policy keeps compute and storage exclusively on dedicated private infrastructure owned or operated by the institution.',
  },
  {
    id: 'DM-3',
    category: 'deployment',
    priority: 3,
    condition: 'Shared across partner colleges / consortium = true',
    outcome: 'Community',
    rationale:
      'Institutions with shared governance and compliance needs pool infrastructure costs and security standards on a community cloud.',
  },
  {
    id: 'DM-4',
    category: 'deployment',
    priority: 4,
    condition: 'Default (no residency restriction, not a multi-institution consortium)',
    outcome: 'Public',
    rationale:
      'Public cloud provides on-demand elasticity, pay-as-you-go billing, and zero upfront hardware capex — ideal for startups and campus apps.',
  },
];

export function recommendArchitecture(
  input: WorkloadInput,
  costOptions: CostOptionBreakdown[]
): RecommendationResult {
  const peakRps = Math.max(...input.trafficCurve, 0);
  const sumRps = input.trafficCurve.reduce((acc, v) => acc + v, 0);
  const avgRps = sumRps / input.trafficCurve.length;
  const peakToAvgRatio = avgRps > 0 ? peakRps / avgRps : 1;

  const cloudOptions = costOptions.filter((opt) => opt.id !== 'on-premise');
  const cheapestCloud = cloudOptions.reduce((best, curr) =>
    curr.totalInr < best.totalInr ? curr : best
  );

  const saasOption = costOptions.find((o) => o.id === 'saas')!;
  const paasOption = costOptions.find((o) => o.id === 'paas')!;

  // 1. Service Model selection
  let serviceModel: ServiceModel;
  let serviceRuleId: string;
  let serviceReason: string;

  if (input.osControlNeeded) {
    serviceModel = 'IaaS';
    serviceRuleId = 'SM-1';
    serviceReason =
      'OS-level control is required, so you need IaaS virtual machines with root access for custom packages, kernels, or runtime configuration.';
  } else if (input.dataMustStayOnCampus) {
    serviceModel = 'IaaS';
    serviceRuleId = 'SM-2';
    serviceReason =
      'Data must stay on campus, so self-hosted IaaS VMs on campus infrastructure are recommended instead of vendor-hosted SaaS.';
  } else if (
    saasOption.totalInr <= cheapestCloud.totalInr ||
    (input.users <= 150 && peakRps <= 60 && saasOption.totalInr <= paasOption.totalInr * 1.15)
  ) {
    serviceModel = 'SaaS';
    serviceRuleId = 'SM-3';
    serviceReason =
      `With ${input.users} users and no OS-level control needed, SaaS (₹${Math.round(
        saasOption.totalInr
      ).toLocaleString('en-IN')}/mo) avoids server operations and fits your scale efficiently.`;
  } else {
    serviceModel = 'PaaS';
    serviceRuleId = 'SM-4';
    serviceReason =
      peakToAvgRatio >= 1.8
        ? `No OS-level access is required and traffic is bursty (${peakToAvgRatio.toFixed(
            1
          )}× peak-to-average). PaaS auto-scales app instances cleanly while eliminating VM maintenance.`
        : `No OS-level access or campus residency constraint is set. PaaS balances cost and developer velocity by letting the platform manage runtimes, patching, and scaling.`;
  }

  // 2. Deployment Model selection
  let deploymentModel: DeploymentModel;
  let deploymentRuleId: string;
  let deploymentReason: string;

  if (input.dataMustStayOnCampus && (peakToAvgRatio >= 2.5 || input.dataOutGb >= 500)) {
    deploymentModel = 'Hybrid';
    deploymentRuleId = 'DM-1';
    const trigger =
      peakToAvgRatio >= 2.5
        ? `high burst ratio (${peakToAvgRatio.toFixed(1)}× peak/avg)`
        : `large outbound transfer (${input.dataOutGb} GB/month)`;
    deploymentReason = `Campus residency is mandatory, but ${trigger} makes pure private hardware wasteful or slow to scale. Keep core data private on campus and burst stateless traffic to public cloud.`;
  } else if (input.dataMustStayOnCampus) {
    deploymentModel = 'Private';
    deploymentRuleId = 'DM-2';
    deploymentReason =
      'Data must stay on campus and traffic/egress are predictable enough for dedicated private infrastructure inside the campus data centre.';
  } else if (input.sharedConsortium) {
    deploymentModel = 'Community';
    deploymentRuleId = 'DM-3';
    deploymentReason =
      'This workload is shared across partner colleges/consortium members, making a community cloud ideal for pooled cost and shared compliance.';
  } else {
    deploymentModel = 'Public';
    deploymentRuleId = 'DM-4';
    deploymentReason =
      'With no campus residency lock-in or consortium requirement, public cloud delivers instant elasticity, measured pay-as-you-go billing, and zero upfront capex.';
  }

  return {
    serviceModel,
    serviceRuleId,
    serviceReason,
    deploymentModel,
    deploymentRuleId,
    deploymentReason,
    keySignals: {
      peakRps: round2(peakRps),
      avgRps: round2(avgRps),
      peakToAvgRatio: round2(peakToAvgRatio),
      cheapestOptionId: cheapestCloud.id,
    },
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
