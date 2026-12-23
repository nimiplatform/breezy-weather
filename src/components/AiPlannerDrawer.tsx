import { useEffect, useRef, useState } from 'react';
import {
  BookmarkCheck,
  Clock,
  Layers,
  Loader2,
  ShieldAlert,
  Sparkles,
  Square,
  Wand2,
  X,
} from 'lucide-react';
import { formatTemp, formatWind, getAqiTier, getUvTier } from '@/core/weather';
import type { CityWeather, UnitPrefs } from '@/core/types';
import {
  SAMPLE_PLANNER_PROMPT,
  streamWeatherPlan,
  WEATHER_PLANNER_SLOT_ID,
  type WeatherPlanDraft,
} from '@/nimi/planner';

interface AiPlannerDrawerProps {
  readonly city: CityWeather;
  readonly units: UnitPrefs;
  readonly onClose: () => void;
  readonly onSavePlan: (city: CityWeather, draft: WeatherPlanDraft) => void;
}

export function AiPlannerDrawer({
  city,
  units,
  onClose,
  onSavePlan,
}: AiPlannerDrawerProps) {
  const [prompt, setPrompt] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamPreview, setStreamPreview] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [planResult, setPlanResult] = useState<WeatherPlanDraft | null>(null);
  const [savedFeedback, setSavedFeedback] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const obs = city.observation;

  const handleLoadSample = () => {
    setErrorMessage(null);
    setSavedFeedback(false);
    setPrompt(SAMPLE_PLANNER_PROMPT);
  };

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
  };

  const handleGenerate = async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setStreaming(true);
    setErrorMessage(null);
    setStreamPreview('');
    setPlanResult(null);
    setSavedFeedback(false);

    const outcome = await streamWeatherPlan({
      city,
      units,
      userPrompt: prompt.trim() || SAMPLE_PLANNER_PROMPT,
      signal: controller.signal,
      onDelta: (_delta, accumulated) => setStreamPreview(accumulated),
    });

    if (abortRef.current === controller) {
      abortRef.current = null;
    }
    setStreaming(false);

    if (outcome.status === 'completed') {
      setPlanResult(outcome.data);
    } else if (outcome.status === 'failed') {
      setErrorMessage(outcome.message);
    }
  };

  const handleSave = () => {
    if (!planResult) return;
    onSavePlan(city, planResult);
    setSavedFeedback(true);
  };

  return (
    <aside
      data-testid="bw-ai-drawer"
      aria-label="AI Outdoor and Weather Planner"
      className="fixed inset-y-0 right-0 z-30 flex w-full max-w-md flex-col border-l border-[var(--bw-drawer-border)] bg-[var(--bw-drawer-bg)] text-[var(--bw-text)] shadow-2xl"
    >
      <div className="flex items-start justify-between gap-3 border-b border-[var(--bw-drawer-border)] px-4 py-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--bw-accent)]" />
            <h2 className="text-sm font-bold text-[var(--bw-text)]">
              AI Outdoor &amp; Weather Planner
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[var(--bw-text-muted)]">
            On-demand dry windows, clothing layers &amp; gear checklists grounded in live Open-Meteo
            observations.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close AI Weather Planner"
          className="rounded-lg p-1.5 text-[var(--bw-text-muted)] hover:bg-slate-500/15"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 border-b border-[var(--bw-drawer-border)] bg-slate-500/5 px-4 py-2">
        <span className="text-[11px] font-medium text-[var(--bw-text-muted)]">Model</span>
        <nimi-model-pill slot-id={WEATHER_PLANNER_SLOT_ID}></nimi-model-pill>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        <div className="rounded-2xl border border-[var(--bw-drawer-border)] bg-slate-500/5 p-3">
          {obs ? (
            <>
              <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--bw-accent-strong)]">
                <span>Live Open-Meteo Context</span>
                <span>{obs.lastSyncedIso}</span>
              </div>
              <div className="mt-1 text-xs font-bold text-[var(--bw-text)]">
                {city.name}
                {city.country ? `, ${city.country}` : ''} · {formatTemp(obs.currentTempC, units.temp)} ·{' '}
                {obs.conditionLabel}
              </div>
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-[var(--bw-text-muted)]">
                <span>Wind {formatWind(obs.windKmh, units.wind)}</span>
                {obs.aqi && (
                  <span>
                    AQI {obs.aqi.aqi} ({getAqiTier(obs.aqi.aqi).level})
                  </span>
                )}
                <span>
                  UV {obs.uvIndex.toFixed(1)} ({getUvTier(obs.uvIndex).level})
                </span>
                <span>Golden Hour {obs.astronomy.goldenHourEvening}</span>
              </div>
            </>
          ) : (
            <div className="text-xs text-amber-700 dark:text-amber-300">
              No live Open-Meteo observation is loaded for {city.name} yet. Sync Open-Meteo first to
              generate a grounded outdoor plan.
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="bw-ai-input"
              className="text-xs font-semibold text-[var(--bw-text-secondary)]"
            >
              Outdoor Activity, Commute or Trip Plan
            </label>
            <button
              type="button"
              data-testid="bw-ai-sample-btn"
              onClick={handleLoadSample}
              className="text-xs font-semibold text-[var(--bw-accent-strong)] hover:underline"
            >
              Load Sample
            </button>
          </div>

          <textarea
            id="bw-ai-input"
            data-testid="bw-ai-input"
            rows={4}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g., Plan a 2-hour sunset photography walk & coffee stop today — pick the best dry golden-hour window, clothing layers, and gear checklist"
            className="w-full rounded-2xl border border-[var(--bw-drawer-border)] bg-slate-500/5 p-3 text-xs text-[var(--bw-text)] outline-none focus:border-[var(--bw-accent)]"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="bw-ai-generate-btn"
            disabled={streaming || !obs}
            onClick={() => void handleGenerate()}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--bw-accent)] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[var(--bw-accent-strong)] disabled:opacity-50"
          >
            {streaming ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Analyzing Forecast…</span>
              </>
            ) : (
              <>
                <Wand2 className="h-3.5 w-3.5" />
                <span>Generate Outdoor Plan</span>
              </>
            )}
          </button>

          {streaming && (
            <button
              type="button"
              onClick={handleStop}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--bw-drawer-border)] px-3 py-2.5 text-xs font-semibold text-[var(--bw-text-secondary)] hover:bg-slate-500/10"
            >
              <Square className="h-3 w-3" />
              <span>Stop</span>
            </button>
          )}
        </div>

        {errorMessage && (
          <div
            data-testid="bw-ai-error"
            role="alert"
            className="rounded-2xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-600 dark:text-rose-300"
          >
            {errorMessage}
          </div>
        )}

        {streaming && streamPreview && (
          <div className="rounded-2xl border border-[var(--bw-drawer-border)] bg-slate-500/5 p-3">
            <div className="mb-1 text-[11px] font-semibold text-[var(--bw-text-muted)]">
              Streaming forecast synthesis…
            </div>
            <pre className="max-h-36 overflow-y-auto whitespace-pre-wrap font-mono text-[11px] text-[var(--bw-text-secondary)]">
              {streamPreview}
            </pre>
          </div>
        )}

        {planResult && (
          <div className="space-y-3 rounded-2xl border border-[var(--bw-drawer-border)] bg-slate-500/5 p-4">
            <div>
              <h3 className="text-sm font-bold text-[var(--bw-text)]">{planResult.planTitle}</h3>
              <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-[var(--bw-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--bw-accent-strong)]">
                <Clock className="h-3 w-3" />
                <span>{planResult.bestWindow}</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--bw-text-secondary)]">
                {planResult.weatherSummary}
              </p>
            </div>

            <div>
              <h4 className="flex items-center gap-1 text-[11px] font-semibold tracking-wide text-[var(--bw-text-muted)] uppercase">
                <Layers className="h-3 w-3" />
                <span>Clothing Layers</span>
              </h4>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-[var(--bw-text-secondary)]">
                {planResult.clothingLayers.map((layer, idx) => (
                  <li key={idx}>{layer}</li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="text-[11px] font-semibold tracking-wide text-[var(--bw-text-muted)] uppercase">
                Gear Checklist ({planResult.gearChecklist.length})
              </h4>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-[var(--bw-text-secondary)]">
                {planResult.gearChecklist.map((gear, idx) => (
                  <li key={idx}>{gear}</li>
                ))}
              </ul>
            </div>

            {planResult.cautions.length > 0 && (
              <div className="rounded-xl bg-amber-500/10 p-2.5">
                <h4 className="flex items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-200">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  <span>Cautions</span>
                </h4>
                <ul className="mt-1 space-y-0.5 text-[11px] text-amber-900 dark:text-amber-200">
                  {planResult.cautions.map((caution, idx) => (
                    <li key={idx}>• {caution}</li>
                  ))}
                </ul>
              </div>
            )}

            <button
              type="button"
              data-testid="bw-ai-save-btn"
              onClick={handleSave}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
            >
              <BookmarkCheck className="h-4 w-4" />
              <span>
                {savedFeedback ? 'Saved to City Notes' : 'Save Trip Plan to City Notes'}
              </span>
            </button>
          </div>
        )}

        <p className="text-[11px] leading-relaxed text-[var(--bw-text-muted)]">
          AI suggestions come from your configured Nimi model — verify official meteorological
          warnings before departing.
        </p>
      </div>
    </aside>
  );
}
