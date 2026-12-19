'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowLeft,
  Database,
  ExternalLink,
  GitCompareArrows,
  Trash2,
} from 'lucide-react';
import { formatInr, formatShortInr } from '@/lib/format';
import type { SavedScenario } from '@/lib/types';

export default function ComparePage() {
  const [scenarios, setScenarios] = useState<SavedScenario[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dbConfigured, setDbConfigured] = useState(true);
  const [idA, setIdA] = useState<string>('');
  const [idB, setIdB] = useState<string>('');

  const loadScenarios = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/scenarios', { cache: 'no-store' });
      const data = await res.json();
      if (res.status === 503) {
        setDbConfigured(false);
        setError(data.error);
        setScenarios([]);
        return;
      }
      if (!res.ok) {
        setError(data.error || 'Could not load scenarios.');
        return;
      }
      setDbConfigured(true);
      const list: SavedScenario[] = data.scenarios ?? [];
      setScenarios(list);
      if (list.length >= 1 && !idA) setIdA(list[0].id);
      if (list.length >= 2 && !idB) setIdB(list[1].id);
    } catch {
      setError('Network error while loading saved scenarios.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadScenarios();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/scenarios/${id}`, { method: 'DELETE' });
      if (res.ok) {
        const remaining = scenarios.filter((s) => s.id !== id);
        setScenarios(remaining);
        if (idA === id) setIdA(remaining[0]?.id ?? '');
        if (idB === id) setIdB(remaining[1]?.id ?? remaining[0]?.id ?? '');
      }
    } catch {
      setError('Failed to delete scenario.');
    }
  };

  const scenarioA = scenarios.find((s) => s.id === idA) ?? null;
  const scenarioB = scenarios.find((s) => s.id === idB) ?? null;

  const comparisonChartData = useMemo(() => {
    if (!scenarioA || !scenarioB) return [];
    return scenarioA.estimate.costOptions.map((optA) => {
      const optB = scenarioB.estimate.costOptions.find((o) => o.id === optA.id);
      return {
        name: optA.name.replace(' (Bonus)', '').replace(' Instances', ''),
        [scenarioA.name]: Math.round(optA.totalInr),
        [scenarioB.name]: Math.round(optB?.totalInr ?? 0),
      };
    });
  }, [scenarioA, scenarioB]);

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
            Saved Scenarios &amp; Side-by-Side Comparison
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Scenarios persist in PostgreSQL (Neon or Supabase Free) with shareable URLs.
          </p>
        </div>
        <Link href="/" className="btn-primary">
          New Scenario
        </Link>
      </div>

      {!dbConfigured && (
        <div className="card border-amber-200 bg-amber-50 p-5 flex items-start gap-3">
          <Database className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
          <div className="space-y-1 text-sm text-amber-950">
            <p className="font-bold">Cloud PostgreSQL database not connected yet</p>
            <p className="text-xs text-amber-900 leading-relaxed">
              {error} Create a free Neon Postgres or Supabase Postgres database (no credit card
              required), add <code className="font-mono bg-amber-100 px-1 rounded">DATABASE_URL</code>{' '}
              in <code className="font-mono bg-amber-100 px-1 rounded">.env.local</code> (or Vercel
              Environment Variables), and redeploy.
            </p>
          </div>
        </div>
      )}

      {dbConfigured && error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="card p-10 text-center text-sm text-slate-500">
          Loading saved scenarios from PostgreSQL...
        </div>
      ) : scenarios.length === 0 && dbConfigured ? (
        <div className="card p-12 text-center space-y-3">
          <GitCompareArrows className="h-10 w-10 mx-auto text-slate-300" />
          <h2 className="text-base font-bold text-slate-800">No saved scenarios yet</h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Open the Advisor, configure a workload or load a template, and click{' '}
            <strong>Save &amp; Share URL</strong> to store it in Postgres.
          </p>
          <Link href="/" className="btn-primary inline-flex">
            Go to Advisor
          </Link>
        </div>
      ) : (
        scenarios.length > 0 && (
          <>
            {/* Side-by-side Picker */}
            <section className="card p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <GitCompareArrows className="h-4 w-4 text-brand-600" />
                  Compare Two Scenarios Side by Side
                </h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Scenario A</label>
                  <select
                    value={idA}
                    onChange={(e) => setIdA(e.target.value)}
                    className="input-field mt-1"
                  >
                    {scenarios.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.estimate.recommendation.serviceModel} +{' '}
                        {s.estimate.recommendation.deploymentModel})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Scenario B</label>
                  <select
                    value={idB}
                    onChange={(e) => setIdB(e.target.value)}
                    className="input-field mt-1"
                  >
                    {scenarios.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.estimate.recommendation.serviceModel} +{' '}
                        {s.estimate.recommendation.deploymentModel})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {scenarioA && scenarioB && (
                <div className="space-y-5">
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={comparisonChartData} margin={{ top: 10, right: 16, left: 6, bottom: 8 }}>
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
                        <Bar dataKey={scenarioA.name} fill="#2563eb" radius={[6, 6, 0, 0]} />
                        <Bar dataKey={scenarioB.name} fill="#14b8a6" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                        <tr>
                          <th className="px-4 py-3">Metric</th>
                          <th className="px-4 py-3 text-right">{scenarioA.name}</th>
                          <th className="px-4 py-3 text-right">{scenarioB.name}</th>
                          <th className="px-4 py-3 text-right">Difference (B − A)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        <tr>
                          <td className="px-4 py-2.5 font-semibold text-slate-700">Recommendation</td>
                          <td className="px-4 py-2.5 text-right font-semibold text-brand-700">
                            {scenarioA.estimate.recommendation.serviceModel} +{' '}
                            {scenarioA.estimate.recommendation.deploymentModel}
                          </td>
                          <td className="px-4 py-2.5 text-right font-semibold text-teal-700">
                            {scenarioB.estimate.recommendation.serviceModel} +{' '}
                            {scenarioB.estimate.recommendation.deploymentModel}
                          </td>
                          <td className="px-4 py-2.5 text-right text-slate-400">–</td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2.5 font-semibold text-slate-700">Users / Peak RPS</td>
                          <td className="px-4 py-2.5 text-right font-mono">
                            {scenarioA.input.users} / {scenarioA.estimate.elasticity.iaas.peakRps}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono">
                            {scenarioB.input.users} / {scenarioB.estimate.elasticity.iaas.peakRps}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-slate-500">
                            {scenarioB.input.users - scenarioA.input.users} users
                          </td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2.5 font-semibold text-slate-700">
                            Waste Eliminated / SLA Breaches
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono">
                            {scenarioA.estimate.elasticity.iaas.overProvisioningWastePct}% /{' '}
                            {scenarioA.estimate.elasticity.iaas.slaBreachHours.length}h
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono">
                            {scenarioB.estimate.elasticity.iaas.overProvisioningWastePct}% /{' '}
                            {scenarioB.estimate.elasticity.iaas.slaBreachHours.length}h
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-slate-500">
                            {(
                              scenarioB.estimate.elasticity.iaas.overProvisioningWastePct -
                              scenarioA.estimate.elasticity.iaas.overProvisioningWastePct
                            ).toFixed(1)}
                            %
                          </td>
                        </tr>
                        {scenarioA.estimate.costOptions.map((optA) => {
                          const optB = scenarioB.estimate.costOptions.find((o) => o.id === optA.id)!;
                          const diff = optB.totalInr - optA.totalInr;
                          return (
                            <tr key={optA.id}>
                              <td className="px-4 py-2.5 font-semibold text-slate-700">
                                {optA.name}
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono">
                                {formatInr(optA.totalInr)}
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono">
                                {formatInr(optB.totalInr)}
                              </td>
                              <td
                                className={`px-4 py-2.5 text-right font-mono font-semibold ${
                                  diff > 0
                                    ? 'text-red-600'
                                    : diff < 0
                                    ? 'text-emerald-600'
                                    : 'text-slate-500'
                                }`}
                              >
                                {diff > 0 ? '+' : ''}
                                {formatInr(diff)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>

            {/* Saved Scenarios Table */}
            <section className="card overflow-hidden">
              <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5">
                <h2 className="text-sm font-bold text-slate-900">
                  All Saved Scenarios ({scenarios.length})
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50/60 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Scenario</th>
                      <th className="px-4 py-3">Recommendation</th>
                      <th className="px-4 py-3 text-right">Users</th>
                      <th className="px-4 py-3 text-right">Cheapest / mo</th>
                      <th className="px-4 py-3">Saved At</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {scenarios.map((s) => {
                      const cheapest = s.estimate.costOptions.reduce((b, c) =>
                        c.totalInr < b.totalInr ? c : b
                      );
                      return (
                        <tr key={s.id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3 font-semibold text-slate-900">
                            <Link href={`/scenario/${s.id}`} className="hover:text-brand-600 hover:underline">
                              {s.name}
                            </Link>
                            <span className="block font-mono text-[10px] text-slate-400">
                              /scenario/{s.id}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span className="rounded-full bg-brand-100 px-2 py-0.5 font-semibold text-brand-800">
                              {s.estimate.recommendation.serviceModel}
                            </span>{' '}
                            <span className="rounded-full bg-indigo-100 px-2 py-0.5 font-semibold text-indigo-800">
                              {s.estimate.recommendation.deploymentModel}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-mono">{s.input.users}</td>
                          <td className="px-4 py-3 text-right font-mono font-semibold text-emerald-700">
                            {formatInr(cheapest.totalInr)}
                          </td>
                          <td className="px-4 py-3 text-slate-500">
                            {new Date(s.createdAt).toLocaleString('en-IN')}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <Link
                                href={`/scenario/${s.id}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-slate-700 hover:bg-slate-100"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                                Open
                              </Link>
                              <button
                                onClick={() => handleDelete(s.id)}
                                className="inline-flex items-center rounded-lg border border-red-200 p-1 text-red-600 hover:bg-red-50"
                                title="Delete scenario"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )
      )}
    </div>
  );
}
