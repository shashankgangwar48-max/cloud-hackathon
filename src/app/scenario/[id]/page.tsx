import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Database, GitCompareArrows } from 'lucide-react';
import { ResultsDashboard } from '@/components/ResultsDashboard';
import { getScenarioById, isDatabaseConfigured } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function ScenarioPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  if (!isDatabaseConfigured()) {
    return (
      <div className="card border-amber-200 bg-amber-50 p-8 text-center space-y-3">
        <Database className="h-10 w-10 mx-auto text-amber-600" />
        <h1 className="text-lg font-bold text-amber-950">Database Not Configured</h1>
        <p className="text-sm text-amber-900 max-w-lg mx-auto">
          Configure <code className="font-mono bg-amber-100 px-1 rounded">DATABASE_URL</code> with a
          free Neon or Supabase Postgres database to view saved shareable scenarios.
        </p>
        <Link href="/" className="btn-primary inline-flex">
          Back to Advisor
        </Link>
      </div>
    );
  }

  const scenario = await getScenarioById(id);
  if (!scenario) {
    notFound();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            href="/compare"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Saved Scenarios
          </Link>
          <p className="text-xs text-slate-500">
            Saved on {new Date(scenario.createdAt).toLocaleString('en-IN')} · ID:{' '}
            <span className="font-mono">{scenario.id}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/compare" className="btn-secondary">
            <GitCompareArrows className="h-4 w-4" />
            Compare with another
          </Link>
          <Link href="/" className="btn-primary">
            Create New
          </Link>
        </div>
      </div>

      <ResultsDashboard
        estimate={scenario.estimate}
        shareUrl={`/scenario/${scenario.id}`}
        hideSaveButton
      />
    </div>
  );
}
