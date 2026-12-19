/**
 * Single source of truth for Cloud Hackathon 2026 — Problem 2 (CloudWise).
 * Every system parameter and ABES Cloud rate card value from Page 1 lives here
 * so evaluators can locate and modify them in one place during the viva.
 */

export const HACKATHON_META = {
  problemNumber: 2,
  problemName: 'CloudWise',
  course: 'Fundamental Cloud Computing (25VA302)',
  institution: 'ABES Engineering College, Ghaziabad',
  defaultRollNo: process.env.ROLL_NO || '2500320101055',
} as const;

export const SYSTEM_PARAMETERS = {
  /** Target utilisation per instance (0.70 = 70%) */
  targetUtilisation: 0.7,
  /** Minimum number of running instances at every hour */
  minInstances: 1,
  /** Scale-up delay in hours: a new instance serves traffic only from the next hour */
  scaleUpDelayHours: 1,
  /** Billing month length: 30-day month = 720 hours */
  daysPerMonth: 30,
  hoursPerDay: 24,
  hoursPerMonth: 720,
  /** Horizon for the bonus break-even chart */
  breakEvenHorizonMonths: 60,
} as const;

export type IaasSizeKey = 'small' | 'medium' | 'large';

export interface IaasTier {
  key: IaasSizeKey;
  label: string;
  vcpu: number;
  ramGb: number;
  hourlyRateInr: number;
  capacityRps: number;
}

export const ABES_CLOUD_RATE_CARD = {
  currency: 'INR',
  currencySymbol: '₹',

  iaas: {
    small: {
      key: 'small',
      label: 'IaaS VM Small',
      vcpu: 2,
      ramGb: 4,
      hourlyRateInr: 4,
      capacityRps: 100,
    },
    medium: {
      key: 'medium',
      label: 'IaaS VM Medium',
      vcpu: 4,
      ramGb: 8,
      hourlyRateInr: 8,
      capacityRps: 200,
    },
    large: {
      key: 'large',
      label: 'IaaS VM Large',
      vcpu: 8,
      ramGb: 16,
      hourlyRateInr: 16,
      capacityRps: 400,
    },
  } satisfies Record<IaasSizeKey, IaasTier>,

  /** Reserved IaaS: 40% off, charged for all 720 hours of the month */
  reservedDiscountRate: 0.4,
  reservedMultiplier: 0.6,

  /** PaaS app instance: ₹6/hour, scales one instance at a time, 150 req/s */
  paas: {
    label: 'PaaS App Instance',
    hourlyRateInr: 6,
    capacityRps: 150,
  },

  /** SaaS subscription: ₹150 per user per month, unlimited traffic */
  saas: {
    label: 'SaaS Subscription',
    perUserMonthlyInr: 150,
  },

  /** On-premise server (= VM Large): ₹2,40,000 one-time over 36 months + ₹3,000/month upkeep */
  onPremise: {
    label: 'On-Premise Server (= VM Large)',
    upfrontCostInr: 240000,
    amortizationMonths: 36,
    monthlyPowerAndUpkeepInr: 3000,
    capacityRps: 400,
  },

  /** Cloud block/object storage: ₹2 per GB-month */
  storagePerGbMonthInr: 2,

  /** Data transfer out (egress): ₹5 per GB */
  dataTransferOutPerGbInr: 5,
} as const;
