import { useState } from 'react';
import {
  AlertTriangle,
  Backpack,
  Check,
  CheckCircle2,
  Clock,
  Layers,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { CityWeather, PackingChecklistItem, SavedTripPlan } from '@/core/types';

interface AlertsAndPlansPanelProps {
  readonly city: CityWeather;
  readonly cityPlans: readonly SavedTripPlan[];
  readonly manualChecklist: readonly PackingChecklistItem[];
  readonly onAcknowledgeAlert: (cityId: string, alertId: string) => void;
  readonly onTogglePlanGearItem: (planId: string, itemId: string) => void;
  readonly onDeletePlan: (planId: string) => void;
  readonly onToggleManualItem: (itemId: string) => void;
  readonly onAddManualItem: (text: string) => void;
  readonly onRemoveManualItem: (itemId: string) => void;
  readonly onOpenAiPlanner: () => void;
}

export function AlertsAndPlansPanel({
  city,
  cityPlans,
  manualChecklist,
  onAcknowledgeAlert,
  onTogglePlanGearItem,
  onDeletePlan,
  onToggleManualItem,
  onAddManualItem,
  onRemoveManualItem,
  onOpenAiPlanner,
}: AlertsAndPlansPanelProps) {
  const [newGearText, setNewGearText] = useState('');
  const alerts = city.observation?.alerts ?? [];

  const handleAddChecklist = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newGearText.trim();
    if (!trimmed) return;
    onAddManualItem(trimmed);
    setNewGearText('');
  };

  return (
    <section aria-label="Advisories, Trip Plans and Packing Checklist" className="space-y-4">
      <div className="bw-glass-card rounded-3xl p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            <h2 className="text-sm font-semibold text-[var(--bw-text)]">
              Threshold Advisories ({alerts.length})
            </h2>
          </div>
          <span className="text-[11px] text-[var(--bw-text-muted)]">{city.name}</span>
        </div>

        {!city.observation ? (
          <div className="mt-3 rounded-2xl bg-slate-500/10 px-3.5 py-2.5 text-xs text-[var(--bw-text-muted)]">
            Sync live Open-Meteo telemetry to compute threshold advisories for {city.name}.
          </div>
        ) : alerts.length === 0 ? (
          <div className="mt-3 flex items-center gap-2 rounded-2xl bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              No threshold weather advisories triggered by live Open-Meteo telemetry for {city.name}.
            </span>
          </div>
        ) : (
          <div className="mt-3 space-y-2.5">
            {alerts.map((alert) => {
              const badgeColor =
                alert.severity === 'warning'
                  ? 'bg-rose-500/20 text-rose-700 dark:text-rose-200'
                  : alert.severity === 'watch'
                    ? 'bg-amber-500/20 text-amber-800 dark:text-amber-200'
                    : 'bg-sky-500/20 text-sky-800 dark:text-sky-200';
              return (
                <div
                  key={alert.id}
                  className={`bw-glass-subtle rounded-2xl p-3.5 transition ${
                    alert.acknowledged ? 'opacity-65' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${badgeColor}`}
                        >
                          {alert.severity}
                        </span>
                        <h3 className="text-xs font-bold text-[var(--bw-text)]">{alert.title}</h3>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--bw-text-secondary)]">
                        {alert.headline}
                      </p>
                      <div className="mt-1.5 text-[11px] text-[var(--bw-text-muted)]">
                        {alert.effectiveWindow} · {alert.source}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAcknowledgeAlert(city.id, alert.id)}
                      className="rounded-xl border border-slate-400/25 px-2.5 py-1 text-[11px] font-semibold text-[var(--bw-text-secondary)] hover:bg-white/30 dark:hover:bg-white/10"
                    >
                      {alert.acknowledged ? 'Acknowledged' : 'Acknowledge'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="bw-glass-card rounded-3xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[var(--bw-text)]">
              Saved Outdoor Plans — {city.name} ({cityPlans.length})
            </h2>
            <p className="mt-0.5 text-xs text-[var(--bw-text-muted)]">
              Dry windows, clothing layers, and interactive gear checklists saved to city notes.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAiPlanner}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bw-accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--bw-accent-strong)] transition hover:opacity-90"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Plan with AI</span>
          </button>
        </div>

        {cityPlans.length === 0 ? (
          <div className="mt-3 rounded-2xl border border-dashed border-slate-400/35 px-4 py-5 text-center text-xs text-[var(--bw-text-muted)]">
            No saved outdoor trip plans for {city.name} yet. Open the AI Weather Planner once live
            Open-Meteo data is synced.
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
            {cityPlans.map((plan) => (
              <article
                key={plan.id}
                className="bw-glass-subtle flex flex-col justify-between rounded-2xl p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-full bg-[var(--bw-accent-soft)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--bw-accent-strong)]">
                          {plan.source === 'ai' ? 'AI Plan' : 'Saved Note'}
                        </span>
                        <h3 className="text-xs font-bold text-[var(--bw-text)]">
                          {plan.planTitle}
                        </h3>
                      </div>
                      <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--bw-accent-strong)]">
                        <Clock className="h-3 w-3" />
                        <span>{plan.bestWindow}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeletePlan(plan.id)}
                      aria-label={`Delete plan ${plan.planTitle}`}
                      className="rounded-lg p-1 text-[var(--bw-text-muted)] hover:bg-rose-500/15 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-[var(--bw-text-secondary)]">
                    {plan.weatherSummary}
                  </p>

                  {plan.clothingLayers.length > 0 && (
                    <div className="mt-2.5">
                      <div className="flex items-center gap-1 text-[10px] font-bold tracking-wide text-[var(--bw-text-muted)] uppercase">
                        <Layers className="h-3 w-3" />
                        <span>Clothing Layers</span>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {plan.clothingLayers.map((layer, idx) => (
                          <span
                            key={idx}
                            className="rounded-lg bg-white/50 px-2 py-0.5 text-[11px] text-[var(--bw-text-secondary)] dark:bg-slate-900/45"
                          >
                            {layer}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {plan.gearChecklist.length > 0 && (
                    <div className="mt-2.5 space-y-1">
                      <div className="text-[10px] font-bold tracking-wide text-[var(--bw-text-muted)] uppercase">
                        Gear Checklist
                      </div>
                      {plan.gearChecklist.map((item) => (
                        <label
                          key={item.id}
                          className="flex cursor-pointer items-center gap-2 text-xs text-[var(--bw-text-secondary)]"
                        >
                          <input
                            type="checkbox"
                            checked={item.checked}
                            onChange={() => onTogglePlanGearItem(plan.id, item.id)}
                            className="h-3.5 w-3.5 rounded accent-sky-600"
                          />
                          <span className={item.checked ? 'line-through opacity-60' : ''}>
                            {item.text}
                          </span>
                        </label>
                      ))}
                    </div>
                  )}

                  {plan.cautions.length > 0 && (
                    <ul className="mt-2.5 space-y-1 rounded-xl bg-amber-500/10 px-3 py-2 text-[11px] text-amber-900 dark:text-amber-200">
                      {plan.cautions.map((c, idx) => (
                        <li key={idx}>• {c}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <div className="bw-glass-card rounded-3xl p-5">
        <div className="flex items-center gap-2">
          <Backpack className="h-4 w-4 text-[var(--bw-accent-strong)]" />
          <h2 className="text-sm font-semibold text-[var(--bw-text)]">
            Weather Packing Checklist
          </h2>
        </div>

        <form onSubmit={handleAddChecklist} className="mt-3 flex gap-2">
          <input
            type="text"
            value={newGearText}
            onChange={(e) => setNewGearText(e.target.value)}
            placeholder="Add weather gear item (e.g., rain poncho, tripod, gloves)…"
            aria-label="New packing checklist item"
            className="bw-glass-subtle flex-1 rounded-xl px-3 py-2 text-xs text-[var(--bw-text)] outline-none placeholder:text-[var(--bw-text-muted)] focus:ring-2 focus:ring-sky-500/40"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-xl bg-[var(--bw-accent)] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[var(--bw-accent-strong)]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add</span>
          </button>
        </form>

        <ul className="mt-3 space-y-1.5">
          {manualChecklist.map((item) => (
            <li
              key={item.id}
              className="bw-glass-subtle flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs"
            >
              <button
                type="button"
                onClick={() => onToggleManualItem(item.id)}
                className="flex flex-1 items-center gap-2.5 text-left"
              >
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                    item.checked
                      ? 'border-emerald-500 bg-emerald-500 text-white'
                      : 'border-slate-400/50'
                  }`}
                >
                  {item.checked && <Check className="h-3 w-3" />}
                </span>
                <span
                  className={
                    item.checked
                      ? 'text-[var(--bw-text-muted)] line-through'
                      : 'text-[var(--bw-text)]'
                  }
                >
                  {item.text}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onRemoveManualItem(item.id)}
                aria-label={`Remove ${item.text}`}
                className="rounded-lg p-1 text-[var(--bw-text-muted)] hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
