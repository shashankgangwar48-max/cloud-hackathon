'use client';

import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Cpu,
  HardDrive,
  Network,
  Sparkles,
  Users,
  Wand2,
} from 'lucide-react';
import { estimateWorkload } from '@/lib/estimator';
import { WORKLOAD_TEMPLATES } from '@/lib/templates';
import type { WorkloadInput } from '@/lib/types';
import { ResultsDashboard } from './ResultsDashboard';

const EXAMPLE_PROMPTS = [
  'Food delivery startup for 500 users with lunch and dinner surges, 200 GB storage and 600 GB egress',
  'ABES student grades portal for 1200 students, data must stay on campus, 800 GB storage',
  'Custom Linux ML lab for 90 students needing root SSH and Docker, 1 TB storage, on campus',
];

export function WorkloadAdvisor() {
  const [input, setInput] = useState<WorkloadInput>(WORKLOAD_TEMPLATES[1].input);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNotice, setAiNotice] = useState<{ engine: string; explanation: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedShareUrl, setSavedShareUrl] = useState<string | undefined>(undefined);
  const [showHourlyGrid, setShowHourlyGrid] = useState(false);

  const estimate = useMemo(() => estimateWorkload(input), [input]);
  const maxTraffic = useMemo(() => Math.max(...input.trafficCurve, 1), [input.trafficCurve]);

  const updateField = <K extends keyof WorkloadInput>(key: K, value: WorkloadInput[K]) => {
    setSavedShareUrl(undefined);
    setSaveError(null);
    setInput((prev) => ({ ...prev, [key]: value }));
  };

  const updateHour = (hourIndex: number, raw: string) => {
    const num = Math.max(0, Math.min(100000, Number(raw) || 0));
    setSavedShareUrl(undefined);
    setInput((prev) => {
      const next = [...prev.trafficCurve];
      next[hourIndex] = num;
      return { ...prev, trafficCurve: next };
    });
  };

  const scaleCurve = (factor: number) => {
    setSavedShareUrl(undefined);
    setInput((prev) => ({
      ...prev,
      trafficCurve: prev.trafficCurve.map((v) => Math.max(0, Math.round(v * factor))),
    }));
  };

  const handleApplyTemplate = (templateInput: WorkloadInput) => {
    setSavedShareUrl(undefined);
    setSaveError(null);
    setAiNotice(null);
    setInput({ ...templateInput, trafficCurve: [...templateInput.trafficCurve] });
  };

  const handleAiParse = async (textOverride?: string) => {
    const prompt = (textOverride ?? aiPrompt).trim();
    if (prompt.length < 5) return;
    if (textOverride) setAiPrompt(textOverride);

    setAiLoading(true);
    setAiNotice(null);
    setSaveError(null);
    try {
      const res = await fetch('/api/ai-parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: prompt }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaveError(data.error || 'Could not parse workload description.');
        return;
      }
      setInput(data.workload);
      setSavedShareUrl(undefined);
      setAiNotice({
        engine: data.engine === 'huggingface' ? 'Hugging Face LLM' : 'Local Smart Parser',
        explanation: data.explanation,
      });
    } catch {
      setSaveError('Network error while calling AI parser.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSave = async (): Promise<{ shareUrl: string; id: string } | null> => {
    setSaving(true);
    setSaveError(null);
    try {
      const res = await fetch('/api/scenarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaveError(data.error || 'Unable to save scenario.');
        return null;
      }
      setSavedShareUrl(data.shareUrl);
      return { shareUrl: data.shareUrl, id: data.id };
    } catch {
      setSaveError('Network error while saving scenario.');
      return null;
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero & Plain-English AI Input (Bonus) */}
      <section className="card overflow-hidden bg-gradient-to-br from-slate-900 via-brand-950 to-indigo-950 p-6 text-white">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-brand-200 backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" />
              Optional AI Bonus · Plain-English Workload Parser
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Decide how your workload should run on the cloud.
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Get an explained IaaS, PaaS, or SaaS recommendation, compare ABES Cloud monthly
              bills, simulate 24-hour auto-scaling, and export a shareable PDF report.
            </p>
          </div>

          <div className="w-full max-w-xl rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md">
            <label htmlFor="ai-prompt" className="text-xs font-semibold text-brand-100">
              Describe your workload in plain English
            </label>
            <div className="mt-2 flex gap-2">
              <input
                id="ai-prompt"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAiParse()}
                placeholder="e.g., Food delivery app for 500 users with lunch/dinner peaks..."
                className="flex-1 rounded-xl border border-white/20 bg-white/95 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-brand-400"
              />
              <button
                onClick={() => handleAiParse()}
                disabled={aiLoading || aiPrompt.trim().length < 5}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-500 px-4 py-2 text-sm font-semibold text-white shadow transition hover:bg-brand-400 disabled:opacity-50"
              >
                <Wand2 className="h-4 w-4" />
                {aiLoading ? 'Parsing...' : 'Auto-fill'}
              </button>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {EXAMPLE_PROMPTS.map((ex, idx) => (
                <button
                  key={idx}
                  onClick={() => handleAiParse(ex)}
                  className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] text-slate-200 transition hover:bg-white/20"
                >
                  Try example {idx + 1}
                </button>
              ))}
            </div>
          </div>
        </div>

        {aiNotice && (
          <div className="mt-4 rounded-xl border border-brand-400/30 bg-brand-500/20 px-3.5 py-2 text-xs text-brand-50">
            <span className="font-bold">{aiNotice.engine}:</span> {aiNotice.explanation}
          </div>
        )}
      </section>

      {/* Template Quick Picks */}
      <section className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Load a Preset Template
        </p>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {WORKLOAD_TEMPLATES.map((tpl) => {
            const active = input.name === tpl.input.name;
            return (
              <button
                key={tpl.id}
                onClick={() => handleApplyTemplate(tpl.input)}
                className={`rounded-xl border p-3 text-left transition ${
                  active
                    ? 'border-brand-500 bg-brand-50 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-brand-300 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold text-slate-900 truncate">{tpl.label}</span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-600">
                    {tpl.badge}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] text-slate-500 leading-snug">
                  {tpl.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {saveError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
          <div>
            <span className="font-semibold">Action failed:</span> {saveError}
          </div>
        </div>
      )}

      {/* Main Workspace Grid */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left: Workload Form */}
        <aside className="card p-5 space-y-5 lg:col-span-4 lg:sticky lg:top-20">
          <div>
            <h2 className="text-base font-bold text-slate-900">Workload Inputs</h2>
            <p className="text-xs text-slate-500">
              All costs, recommendations, and charts update instantaneously.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-700">Scenario Name</label>
              <input
                type="text"
                value={input.name}
                onChange={(e) => updateField('name', e.target.value)}
                className="input-field mt-1"
                placeholder="e.g., CampusBite Food Delivery"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="flex items-center gap-1 text-xs font-semibold text-slate-700">
                  <Users className="h-3.5 w-3.5 text-slate-400" />
                  Users
                </label>
                <input
                  type="number"
                  min={1}
                  value={input.users}
                  onChange={(e) => updateField('users', Math.max(1, Number(e.target.value) || 1))}
                  className="input-field mt-1 font-mono"
                />
              </div>

              <div>
                <label className="flex items-center gap-1 text-xs font-semibold text-slate-700">
                  <Cpu className="h-3.5 w-3.5 text-slate-400" />
                  IaaS VM Size
                </label>
                <select
                  value={input.preferredIaasSize}
                  onChange={(e) =>
                    updateField(
                      'preferredIaasSize',
                      e.target.value as WorkloadInput['preferredIaasSize']
                    )
                  }
                  className="input-field mt-1"
                >
                  <option value="auto">Auto (Cheapest)</option>
                  <option value="small">Small (100 req/s)</option>
                  <option value="medium">Medium (200 req/s)</option>
                  <option value="large">Large (400 req/s)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="flex items-center gap-1 text-xs font-semibold text-slate-700">
                  <HardDrive className="h-3.5 w-3.5 text-slate-400" />
                  Storage (GB)
                </label>
                <input
                  type="number"
                  min={0}
                  value={input.storageGb}
                  onChange={(e) =>
                    updateField('storageGb', Math.max(0, Number(e.target.value) || 0))
                  }
                  className="input-field mt-1 font-mono"
                />
              </div>
              <div>
                <label className="flex items-center gap-1 text-xs font-semibold text-slate-700">
                  <Network className="h-3.5 w-3.5 text-slate-400" />
                  Data Out (GB/mo)
                </label>
                <input
                  type="number"
                  min={0}
                  value={input.dataOutGb}
                  onChange={(e) =>
                    updateField('dataOutGb', Math.max(0, Number(e.target.value) || 0))
                  }
                  className="input-field mt-1 font-mono"
                />
              </div>
            </div>

            {/* Constraint Toggles */}
            <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                Governance &amp; Control Constraints
              </p>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={input.osControlNeeded}
                  onChange={(e) => updateField('osControlNeeded', e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
                <span className="text-xs text-slate-700">
                  <span className="font-semibold text-slate-900">OS-level control needed</span>
                  <span className="block text-[11px] text-slate-500">
                    Root SSH, custom kernels, legacy libraries (steers to IaaS).
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={input.dataMustStayOnCampus}
                  onChange={(e) => updateField('dataMustStayOnCampus', e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
                <span className="text-xs text-slate-700">
                  <span className="font-semibold text-slate-900">Data must stay on campus</span>
                  <span className="block text-[11px] text-slate-500">
                    Residency compliance (steers to Private or Hybrid cloud).
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={input.sharedConsortium}
                  onChange={(e) => updateField('sharedConsortium', e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
                <span className="text-xs text-slate-700">
                  <span className="flex items-center gap-1 font-semibold text-slate-900">
                    <Building2 className="h-3.5 w-3.5 text-slate-400" />
                    Shared college consortium
                  </span>
                  <span className="block text-[11px] text-slate-500">
                    Multiple institutions share infra (steers to Community cloud).
                  </span>
                </span>
              </label>
            </div>

            {/* 24-Hour Traffic Curve Mini Visual & Editor */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">
                  24-Hour Traffic Curve (req/s)
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => scaleCurve(0.5)}
                    className="rounded border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    ×0.5
                  </button>
                  <button
                    type="button"
                    onClick={() => scaleCurve(1.5)}
                    className="rounded border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    ×1.5
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowHourlyGrid((s) => !s)}
                    className="rounded border border-brand-200 bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-700 hover:bg-brand-100"
                  >
                    {showHourlyGrid ? 'Hide Grid' : 'Edit 24h'}
                  </button>
                </div>
              </div>

              {/* Sparkline bars */}
              <div className="flex h-20 items-end gap-[2px] rounded-xl border border-slate-200 bg-slate-50 p-2">
                {input.trafficCurve.map((val, idx) => {
                  const pct = Math.max(4, Math.round((val / maxTraffic) * 100));
                  const isBreach = estimate.elasticity.iaas.slaBreachHours.includes(idx);
                  return (
                    <div
                      key={idx}
                      title={`${String(idx).padStart(2, '0')}:00 — ${val} req/s${isBreach ? ' (SLA Breach)' : ''}`}
                      className={`flex-1 rounded-t transition-all ${
                        isBreach ? 'bg-amber-500' : 'bg-brand-500'
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  );
                })}
              </div>
              <div className="flex justify-between text-[10px] font-mono text-slate-400 px-1">
                <span>00:00</span>
                <span>Peak: {maxTraffic} req/s</span>
                <span>23:00</span>
              </div>

              {showHourlyGrid && (
                <div className="grid grid-cols-4 gap-1.5 pt-2 max-h-60 overflow-y-auto pr-1">
                  {input.trafficCurve.map((val, h) => (
                    <div key={h} className="space-y-0.5">
                      <span className="block text-[10px] font-mono text-slate-500">
                        {String(h).padStart(2, '0')}h
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={val}
                        onChange={(e) => updateHour(h, e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-1.5 py-1 text-[11px] font-mono focus:border-brand-500 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Right: Results Dashboard */}
        <section className="lg:col-span-8 min-w-0">
          <ResultsDashboard
            estimate={estimate}
            onSave={handleSave}
            saving={saving}
            shareUrl={savedShareUrl}
          />
        </section>
      </div>
    </div>
  );
}
