import Link from 'next/link';
import { ArrowLeft, BookOpen, Calculator, ShieldCheck } from 'lucide-react';
import { ABES_CLOUD_RATE_CARD, SYSTEM_PARAMETERS } from '@/config/cloudwise.config';
import { formatInr } from '@/lib/format';
import { DECISION_RULES } from '@/lib/recommender';

export default function HowWeDecidePage() {
  const serviceRules = DECISION_RULES.filter((r) => r.category === 'service');
  const deploymentRules = DECISION_RULES.filter((r) => r.category === 'deployment');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Advisor
          </Link>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            How CloudWise Decides
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Every recommendation rule, scaling formula, system parameter, and ABES Cloud rate card
            price — rendered directly from the same TypeScript modules executed by the advisor.
          </p>
        </div>
      </div>

      {/* Service Model Rules */}
      <section className="card overflow-hidden">
        <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <BookOpen className="h-4 w-4 text-brand-600" />
          <h2 className="text-sm font-bold text-slate-900">
            Service Model Rules (evaluated top-to-bottom · first match wins)
          </h2>
        </div>
        <div className="divide-y divide-slate-100">
          {serviceRules.map((rule) => (
            <div key={rule.id} className="grid gap-3 p-5 md:grid-cols-12 md:items-center">
              <div className="md:col-span-1">
                <span className="rounded-lg bg-slate-100 px-2 py-1 font-mono text-xs font-bold text-slate-700">
                  {rule.id}
                </span>
              </div>
              <div className="md:col-span-4 text-sm font-semibold text-slate-900">
                {rule.condition}
              </div>
              <div className="md:col-span-2">
                <span className="inline-flex rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-800">
                  → {rule.outcome}
                </span>
              </div>
              <div className="md:col-span-5 text-xs text-slate-600 leading-relaxed">
                {rule.rationale}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Deployment Model Rules */}
      <section className="card overflow-hidden">
        <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <ShieldCheck className="h-4 w-4 text-indigo-600" />
          <h2 className="text-sm font-bold text-slate-900">
            Deployment Model Rules (evaluated top-to-bottom · first match wins)
          </h2>
        </div>
        <div className="divide-y divide-slate-100">
          {deploymentRules.map((rule) => (
            <div key={rule.id} className="grid gap-3 p-5 md:grid-cols-12 md:items-center">
              <div className="md:col-span-1">
                <span className="rounded-lg bg-slate-100 px-2 py-1 font-mono text-xs font-bold text-slate-700">
                  {rule.id}
                </span>
              </div>
              <div className="md:col-span-4 text-sm font-semibold text-slate-900">
                {rule.condition}
              </div>
              <div className="md:col-span-2">
                <span className="inline-flex rounded-full bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-800">
                  → {rule.outcome}
                </span>
              </div>
              <div className="md:col-span-5 text-xs text-slate-600 leading-relaxed">
                {rule.rationale}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* System Parameters & Formulas */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-brand-600" />
            <h2 className="text-sm font-bold text-slate-900">
              System Parameters (from{' '}
              <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">
                src/config/cloudwise.config.ts
              </code>
              )
            </h2>
          </div>
          <div className="divide-y divide-slate-100 text-sm">
            <div className="flex justify-between py-2.5">
              <span className="text-slate-600">Target utilisation per instance</span>
              <span className="font-mono font-bold text-slate-900">
                {Math.round(SYSTEM_PARAMETERS.targetUtilisation * 100)}%
              </span>
            </div>
            <div className="flex justify-between py-2.5">
              <span className="text-slate-600">Minimum instances (every hour)</span>
              <span className="font-mono font-bold text-slate-900">
                {SYSTEM_PARAMETERS.minInstances}
              </span>
            </div>
            <div className="flex justify-between py-2.5">
              <span className="text-slate-600">Scale-up delay</span>
              <span className="font-mono font-bold text-slate-900">
                {SYSTEM_PARAMETERS.scaleUpDelayHours} hour
              </span>
            </div>
            <div className="flex justify-between py-2.5">
              <span className="text-slate-600">Billing month length</span>
              <span className="font-mono font-bold text-slate-900">
                {SYSTEM_PARAMETERS.daysPerMonth} days ({SYSTEM_PARAMETERS.hoursPerMonth} hrs)
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs text-slate-700">
            <p className="font-bold text-slate-900">Exact Formulas Used</p>
            <p className="font-mono bg-white border border-slate-200 rounded-lg p-2">
              needed(h) = max(1, ceil(rps(h) / (capacity × 0.70)))
            </p>
            <p className="font-mono bg-white border border-slate-200 rounded-lg p-2">
              active(h) = min(needed(h), needed((h - 1 + 24) % 24))
            </p>
            <p className="font-mono bg-white border border-slate-200 rounded-lg p-2">
              waste_% = (fixedInstHours - scaledInstHours) / fixedInstHours × 100
            </p>
          </div>
        </section>

        {/* Rate Card Table */}
        <section className="card overflow-hidden">
          <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5">
            <h2 className="text-sm font-bold text-slate-900">ABES Cloud Rate Card (Fictional)</h2>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/70 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Option</th>
                <th className="px-4 py-2.5">Price</th>
                <th className="px-4 py-2.5 text-right">Capacity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {Object.values(ABES_CLOUD_RATE_CARD.iaas).map((tier) => (
                <tr key={tier.key}>
                  <td className="px-4 py-2.5 font-semibold text-slate-800">
                    {tier.label} ({tier.vcpu} vCPU, {tier.ramGb} GB)
                  </td>
                  <td className="px-4 py-2.5 font-mono">₹{tier.hourlyRateInr} / hr</td>
                  <td className="px-4 py-2.5 font-mono text-right">{tier.capacityRps} req/s</td>
                </tr>
              ))}
              <tr>
                <td className="px-4 py-2.5 font-semibold text-slate-800">Reserved IaaS (any size)</td>
                <td className="px-4 py-2.5 font-mono">
                  {Math.round(ABES_CLOUD_RATE_CARD.reservedDiscountRate * 100)}% off, 720 hrs/mo
                </td>
                <td className="px-4 py-2.5 text-right">Same as on-demand</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold text-slate-800">PaaS app instance</td>
                <td className="px-4 py-2.5 font-mono">
                  ₹{ABES_CLOUD_RATE_CARD.paas.hourlyRateInr} / hr
                </td>
                <td className="px-4 py-2.5 font-mono text-right">
                  {ABES_CLOUD_RATE_CARD.paas.capacityRps} req/s
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold text-slate-800">SaaS subscription</td>
                <td className="px-4 py-2.5 font-mono">
                  ₹{ABES_CLOUD_RATE_CARD.saas.perUserMonthlyInr} / user / mo
                </td>
                <td className="px-4 py-2.5 text-right">Unlimited</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold text-slate-800">
                  On-premise server (= VM Large)
                </td>
                <td className="px-4 py-2.5 font-mono">
                  {formatInr(ABES_CLOUD_RATE_CARD.onPremise.upfrontCostInr)} /{' '}
                  {ABES_CLOUD_RATE_CARD.onPremise.amortizationMonths}mo +{' '}
                  {formatInr(ABES_CLOUD_RATE_CARD.onPremise.monthlyPowerAndUpkeepInr)}/mo
                </td>
                <td className="px-4 py-2.5 font-mono text-right">
                  {ABES_CLOUD_RATE_CARD.onPremise.capacityRps} req/s
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold text-slate-800">Storage</td>
                <td className="px-4 py-2.5 font-mono">
                  ₹{ABES_CLOUD_RATE_CARD.storagePerGbMonthInr} / GB-month
                </td>
                <td className="px-4 py-2.5 text-right">–</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold text-slate-800">Data transfer out</td>
                <td className="px-4 py-2.5 font-mono">
                  ₹{ABES_CLOUD_RATE_CARD.dataTransferOutPerGbInr} / GB
                </td>
                <td className="px-4 py-2.5 text-right">–</td>
              </tr>
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
