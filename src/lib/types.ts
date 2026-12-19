import { z } from 'zod';
import type { IaasSizeKey } from '../config/cloudwise.config';

export const WorkloadInputSchema = z.object({
  name: z.string().trim().min(1, 'Scenario name is required').max(120).default('Untitled Workload'),
  users: z.coerce.number().int().min(1, 'Users must be at least 1').max(1_000_000),
  trafficCurve: z
    .array(z.coerce.number().min(0, 'RPS cannot be negative').max(100_000))
    .length(24, 'Traffic curve must contain exactly 24 hourly RPS values'),
  storageGb: z.coerce.number().min(0, 'Storage cannot be negative').max(1_000_000),
  dataOutGb: z.coerce.number().min(0, 'Data transfer cannot be negative').max(1_000_000),
  osControlNeeded: z.boolean().default(false),
  dataMustStayOnCampus: z.boolean().default(false),
  sharedConsortium: z.boolean().default(false),
  preferredIaasSize: z.enum(['auto', 'small', 'medium', 'large']).default('auto'),
});

export type WorkloadInput = z.infer<typeof WorkloadInputSchema>;

export type ServiceModel = 'IaaS' | 'PaaS' | 'SaaS';
export type DeploymentModel = 'Public' | 'Private' | 'Hybrid' | 'Community';

export interface DecisionRule {
  id: string;
  category: 'service' | 'deployment';
  priority: number;
  condition: string;
  outcome: ServiceModel | DeploymentModel;
  rationale: string;
}

export interface RecommendationResult {
  serviceModel: ServiceModel;
  serviceRuleId: string;
  serviceReason: string;
  deploymentModel: DeploymentModel;
  deploymentRuleId: string;
  deploymentReason: string;
  keySignals: {
    peakRps: number;
    avgRps: number;
    peakToAvgRatio: number;
    cheapestOptionId: string;
  };
}

export interface CostOptionBreakdown {
  id: 'iaas-on-demand' | 'iaas-reserved' | 'iaas-mixed' | 'paas' | 'saas' | 'on-premise';
  name: string;
  subtitle: string;
  category: 'IaaS' | 'PaaS' | 'SaaS' | 'On-Premise';
  computeInr: number;
  storageInr: number;
  transferInr: number;
  totalInr: number;
  unitSummary: string;
  notes: string;
  isRecommended?: boolean;
  isCheapest?: boolean;
}

export interface HourlyElasticityPoint {
  hour: number;
  hourLabel: string;
  rps: number;
  neededInstances: number;
  activeInstances: number;
  fixedInstances: number;
  effectiveCapacityRps: number;
  rawCapacityRps: number;
  isSlaBreach: boolean;
  deficitInstances: number;
  deficitRps: number;
  hourlyScaledCostInr: number;
  hourlyFixedCostInr: number;
}

export interface ElasticitySimulationResult {
  modelLabel: string;
  capacityPerInstanceRps: number;
  effectiveCapacityPerInstanceRps: number;
  hourlyRateInr: number;
  targetUtilisation: number;
  minInstances: number;
  scaleUpDelayHours: number;
  hourly: HourlyElasticityPoint[];
  peakRps: number;
  avgRps: number;
  minRps: number;
  peakInstances: number;
  dailyScaledInstanceHours: number;
  dailyFixedInstanceHours: number;
  monthlyScaledInstanceHours: number;
  monthlyFixedInstanceHours: number;
  overProvisioningWastePct: number;
  monthlyScaledComputeInr: number;
  monthlyFixedComputeInr: number;
  monthlySavingsInr: number;
  slaBreachHours: number[];
  totalDeficitRpsHours: number;
}

export interface MixedPlanPoint {
  reservedInstances: number;
  reservedMonthlyInr: number;
  onDemandBurstMonthlyInr: number;
  totalComputeMonthlyInr: number;
  totalWithStorageTransferInr: number;
}

export interface MixedPlanResult {
  iaasSize: IaasSizeKey;
  iaasLabel: string;
  optimalReservedInstances: number;
  peakInstances: number;
  reservedMonthlyInr: number;
  onDemandBurstMonthlyInr: number;
  totalComputeMonthlyInr: number;
  savingsVsOnDemandInr: number;
  savingsVsReservedInr: number;
  savingsVsFixedInr: number;
  sweep: MixedPlanPoint[];
}

export interface BreakEvenPoint {
  month: number;
  onPremiseCumulativeInr: number;
  iaasOnDemandCumulativeInr: number;
  iaasReservedCumulativeInr: number;
  iaasMixedCumulativeInr: number;
  paasCumulativeInr: number;
  saasCumulativeInr: number;
}

export interface BreakEvenResult {
  serversNeeded: number;
  upfrontCapexInr: number;
  monthlyOpexInr: number;
  breakEvenMonths: {
    vsIaasOnDemand: number | null;
    vsIaasReserved: number | null;
    vsIaasMixed: number | null;
    vsPaas: number | null;
    vsSaas: number | null;
  };
  horizonMonths: number;
  series: BreakEvenPoint[];
}

export interface EstimateResult {
  input: WorkloadInput;
  selectedIaasSize: IaasSizeKey;
  iaasTierComparison: Array<{
    size: IaasSizeKey;
    label: string;
    capacityRps: number;
    hourlyRateInr: number;
    peakInstances: number;
    onDemandComputeInr: number;
    reservedComputeInr: number;
    mixedComputeInr: number;
    optimalReserved: number;
  }>;
  costOptions: CostOptionBreakdown[];
  elasticity: {
    iaas: ElasticitySimulationResult;
    paas: ElasticitySimulationResult;
  };
  mixedPlan: MixedPlanResult;
  breakEven: BreakEvenResult;
  recommendation: RecommendationResult;
  parametersSnapshot: {
    targetUtilisation: number;
    minInstances: number;
    scaleUpDelayHours: number;
    hoursPerMonth: number;
    reservedDiscountRate: number;
  };
  generatedAt: string;
}

export interface SavedScenario {
  id: string;
  name: string;
  input: WorkloadInput;
  estimate: EstimateResult;
  createdAt: string;
}
