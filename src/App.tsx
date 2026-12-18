import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Bookmark,
  CloudSun,
  Droplets,
  Eye,
  Gauge,
  Moon,
  Plus,
  RefreshCw,
  Sparkles,
  Sun,
  SunMoon,
  Thermometer,
  Trash2,
} from 'lucide-react';
import {
  fetchOpenMeteoCityUpdate,
  formatPressure,
  formatTemp,
  formatTempNumber,
  loadBreezyState,
  saveBreezyState,
} from '@/core/weather';
import type {
  BreezyWeatherState,
  CityWeather,
  PressureUnit,
  SavedTripPlan,
  TempUnit,
  ThemeMode,
  WindUnit,
} from '@/core/types';
import { attachBreezyForecastProvider } from '@/nimi/forecast-provider';
import type { WeatherPlanDraft } from '@/nimi/planner';
import { startPassiveNimiLifecycleObserver } from '@/nimi/runtime';
import { AiPlannerDrawer } from './components/AiPlannerDrawer';
import { AlertsAndPlansPanel } from './components/AlertsAndPlansPanel';
import { AtmosphericMetricsGrid } from './components/AtmosphericMetricsGrid';
import { AddCityModal, ArchiveModal } from './components/CityAndArchiveModals';
import { DailyForecastCard } from './components/DailyForecastCard';
import { HourlyForecastChart } from './components/HourlyForecastChart';
import { SkyAmbientBackdrop, WeatherConditionIcon } from './components/WeatherIcons';

function detectSystemDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export default function App() {
  const [state, setState] = useState<BreezyWeatherState>(() => loadBreezyState());
  const [systemDark, setSystemDark] = useState<boolean>(() => detectSystemDark());
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [addCityOpen, setAddCityOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [syncingCityId, setSyncingCityId] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;

  // Persist locally on every state update
  useEffect(() => {
    saveBreezyState(state);
  }, [state]);

  // Track OS prefers-color-scheme for `surface_tone: auto`
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  // Passive Nimi lifecycle observer & cross-app forecast provider (zero startup prompts)
  useEffect(() => {
    const stopLifecycle = startPassiveNimiLifecycleObserver();
    const stopProvider = attachBreezyForecastProvider({
      readState: () => stateRef.current,
    });
    return () => {
      stopProvider();
      stopLifecycle();
    };
  }, []);

  const activeCity: CityWeather = useMemo(
    () => state.cities.find((c) => c.id === state.activeCityId) ?? state.cities[0],
    [state.cities, state.activeCityId],
  );

  const cityPlans = useMemo(
    () => state.savedPlans.filter((p) => p.cityId === activeCity.id),
    [state.savedPlans, activeCity.id],
  );

  const isDarkEffective =
    state.themeMode === 'dark' || (state.themeMode === 'auto' && systemDark);
  const skyClass = `bw-sky-${activeCity.condition}`;
  const darkClass = isDarkEffective ? 'bw-theme-dark dark' : '';

  const cycleTempUnit = () => {
    const next: TempUnit = state.units.temp === 'C' ? 'F' : 'C';
    setState((prev) => ({ ...prev, units: { ...prev.units, temp: next } }));
  };

  const cycleWindUnit = () => {
    const order: readonly WindUnit[] = ['km/h', 'mph', 'm/s'];
    const next = order[(order.indexOf(state.units.wind) + 1) % order.length];
    setState((prev) => ({ ...prev, units: { ...prev.units, wind: next } }));
  };

  const cyclePressureUnit = () => {
    const next: PressureUnit = state.units.pressure === 'hPa' ? 'inHg' : 'hPa';
    setState((prev) => ({ ...prev, units: { ...prev.units, pressure: next } }));
  };

  const cycleThemeMode = () => {
    const order: readonly ThemeMode[] = ['auto', 'light', 'dark'];
    const next = order[(order.indexOf(state.themeMode) + 1) % order.length];
    setState((prev) => ({ ...prev, themeMode: next }));
  };

  const handleSelectCity = (cityId: string) => {
    setSyncNotice(null);
    setState((prev) => ({ ...prev, activeCityId: cityId }));
  };

  const handleAddCity = (city: CityWeather) => {
    setSyncNotice(null);
    setState((prev) => ({
      ...prev,
      activeCityId: city.id,
      cities: [...prev.cities, city],
    }));
  };

  const handleRemoveCity = (cityId: string) => {
    setState((prev) => {
      if (prev.cities.length <= 1) return prev;
      const nextCities = prev.cities.filter((c) => c.id !== cityId);
      const nextActive =
        prev.activeCityId === cityId ? nextCities[0].id : prev.activeCityId;
      return {
        ...prev,
        activeCityId: nextActive,
        cities: nextCities,
      };
    });
  };

  const handleSyncOpenMeteo = async () => {
    setSyncingCityId(activeCity.id);
    setSyncNotice(null);
    try {
      const updated = await fetchOpenMeteoCityUpdate(activeCity);
      setState((prev) => ({
        ...prev,
        cities: prev.cities.map((c) => (c.id === updated.id ? updated : c)),
      }));
      setSyncNotice(`Live Open-Meteo weather synced for ${updated.name}.`);
    } catch {
      setSyncNotice(
        `Offline mode active — keeping local observatory forecast for ${activeCity.name}.`,
      );
    } finally {
      setSyncingCityId(null);
    }
  };

  const handleAcknowledgeAlert = (cityId: string, alertId: string) => {
    setState((prev) => ({
      ...prev,
      cities: prev.cities.map((c) =>
        c.id !== cityId
          ? c
          : {
              ...c,
              alerts: c.alerts.map((a) =>
                a.id === alertId ? { ...a, acknowledged: !a.acknowledged } : a,
              ),
            },
      ),
    }));
  };

  const handleSaveAiPlan = (city: CityWeather, draft: WeatherPlanDraft) => {
    const newPlan: SavedTripPlan = {
      id: `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      cityId: city.id,
      cityName: city.name,
      planTitle: draft.planTitle,
      bestWindow: draft.bestWindow,
      weatherSummary: draft.weatherSummary,
      clothingLayers: [...draft.clothingLayers],
      gearChecklist: draft.gearChecklist.map((text, idx) => ({
        id: `gear-${Date.now()}-${idx}`,
        text,
        checked: false,
        category: 'gear' as const,
      })),
      cautions: [...draft.cautions],
      createdAtIso: new Date().toISOString(),
      source: 'ai',
    };

    setState((prev) => ({
      ...prev,
      savedPlans: [newPlan, ...prev.savedPlans],
    }));
  };

  const handleTogglePlanGearItem = (planId: string, itemId: string) => {
    setState((prev) => ({
      ...prev,
      savedPlans: prev.savedPlans.map((p) =>
        p.id !== planId
          ? p
          : {
              ...p,
              gearChecklist: p.gearChecklist.map((g) =>
                g.id === itemId ? { ...g, checked: !g.checked } : g,
              ),
            },
      ),
    }));
  };

  const handleDeletePlan = (planId: string) => {
    setState((prev) => ({
      ...prev,
      savedPlans: prev.savedPlans.filter((p) => p.id !== planId),
    }));
  };

  const handleToggleManualItem = (itemId: string) => {
    setState((prev) => ({
      ...prev,
      manualPackingChecklist: prev.manualPackingChecklist.map((item) =>
        item.id === itemId ? { ...item, checked: !item.checked } : item,
      ),
    }));
  };

  const handleAddManualItem = (text: string) => {
    setState((prev) => ({
      ...prev,
      manualPackingChecklist: [
        {
          id: `pack-${Date.now()}`,
          text,
          checked: false,
          category: 'gear',
        },
        ...prev.manualPackingChecklist,
      ],
    }));
  };

  const handleRemoveManualItem = (itemId: string) => {
    setState((prev) => ({
      ...prev,
      manualPackingChecklist: prev.manualPackingChecklist.filter((i) => i.id !== itemId),
    }));
  };

  const todayForecast = activeCity.daily[0];
  const totalSavedPlans = state.savedPlans.length;

  return (
    <div className={`bw-sky-canvas relative min-h-screen overflow-x-hidden ${skyClass} ${darkClass}`}>
      <SkyAmbientBackdrop condition={activeCity.condition} />

      <div className="relative z-10 mx-auto max-w-6xl px-4 py-4 sm:px-6 lg:px-8">
        {/* Top Observatory Toolbar (Zero Nimi Status Bars or Login Cards) */}
        <header className="bw-glass-card flex flex-wrap items-center justify-between gap-3 rounded-3xl px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[var(--bw-accent-soft)] text-[var(--bw-accent-strong)]">
              <CloudSun className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-[var(--bw-text)]">
                Breezy Weather
              </h1>
              <p className="text-[11px] text-[var(--bw-text-muted)]">
                Local-First Atmospheric Observatory
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Unit Switchers */}
            <div
              role="group"
              aria-label="Measurement Units"
              className="bw-glass-subtle flex items-center rounded-xl p-0.5 text-[11px] font-semibold"
            >
              <button
                type="button"
                onClick={cycleTempUnit}
                aria-label="Switch temperature unit"
                className="rounded-lg px-2 py-1 text-[var(--bw-text)] hover:bg-white/40 dark:hover:bg-white/10"
              >
                °{state.units.temp}
              </button>
              <button
                type="button"
                onClick={cycleWindUnit}
                aria-label="Switch wind speed unit"
                className="rounded-lg px-2 py-1 text-[var(--bw-text-secondary)] hover:bg-white/40 dark:hover:bg-white/10"
              >
                {state.units.wind}
              </button>
              <button
                type="button"
                onClick={cyclePressureUnit}
                aria-label="Switch atmospheric pressure unit"
                className="rounded-lg px-2 py-1 text-[var(--bw-text-secondary)] hover:bg-white/40 dark:hover:bg-white/10"
              >
                {state.units.pressure}
              </button>
            </div>

            {/* Theme Tone Toggle */}
            <button
              type="button"
              onClick={cycleThemeMode}
              title={`Theme: ${state.themeMode}`}
              aria-label={`Cycle theme mode (current: ${state.themeMode})`}
              className="bw-glass-subtle inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-[var(--bw-text-secondary)] hover:bg-white/40 dark:hover:bg-white/10"
            >
              {state.themeMode === 'dark' ? (
                <Moon className="h-3.5 w-3.5" />
              ) : state.themeMode === 'light' ? (
                <Sun className="h-3.5 w-3.5" />
              ) : (
                <SunMoon className="h-3.5 w-3.5" />
              )}
              <span className="capitalize">{state.themeMode}</span>
            </button>

            {/* Archive / Export-Import */}
            <button
              type="button"
              onClick={() => setArchiveOpen(true)}
              aria-label="Export or import weather logs"
              className="bw-glass-subtle inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-[var(--bw-text-secondary)] hover:bg-white/40 dark:hover:bg-white/10"
            >
              <Archive className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logs</span>
            </button>

            {/* Saved Trip Plan Counter */}
            <span
              data-testid="bw-plan-count"
              className="bw-tabular bw-glass-subtle inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-[var(--bw-text)]"
            >
              <Bookmark className="h-3.5 w-3.5 text-[var(--bw-accent-strong)]" />
              <span>
                {totalSavedPlans} {totalSavedPlans === 1 ? 'plan' : 'plans'}
              </span>
            </span>

            {/* On-Demand AI Planner Button */}
            <button
              type="button"
              data-testid="bw-open-ai-btn"
              onClick={() => setAiDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bw-accent)] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[var(--bw-accent-strong)]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI Planner</span>
            </button>
          </div>
        </header>

        {/* Multi-Location City Switcher Strip */}
        <nav
          aria-label="Saved Locations"
          className="mt-4 flex flex-wrap items-center gap-2"
        >
          {state.cities.map((city) => {
            const isActive = city.id === activeCity.id;
            return (
              <div
                key={city.id}
                className={`group flex items-center rounded-2xl transition ${
                  isActive
                    ? 'bw-glass-card ring-2 ring-[var(--bw-accent)]'
                    : 'bw-glass-subtle hover:bg-white/65 dark:hover:bg-slate-800/60'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleSelectCity(city.id)}
                  className="flex items-center gap-2 px-3 py-1.5 text-xs"
                >
                  <WeatherConditionIcon condition={city.condition} className="h-4 w-4" />
                  <span className="font-semibold text-[var(--bw-text)]">{city.name}</span>
                  <span className="bw-tabular text-[11px] font-bold text-[var(--bw-accent-strong)]">
                    {formatTempNumber(city.currentTempC, state.units.temp)}
                  </span>
                </button>
                {state.cities.length > 1 && !isActive && (
                  <button
                    type="button"
                    onClick={() => handleRemoveCity(city.id)}
                    aria-label={`Remove ${city.name}`}
                    className="mr-1.5 rounded-lg p-1 text-[var(--bw-text-muted)] opacity-0 transition group-hover:opacity-100 hover:text-rose-600 focus:opacity-100"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => setAddCityOpen(true)}
            className="bw-glass-subtle inline-flex items-center gap-1 rounded-2xl px-3 py-1.5 text-xs font-semibold text-[var(--bw-text-secondary)] transition hover:bg-white/65 dark:hover:bg-slate-800/60"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add City</span>
          </button>

          <button
            type="button"
            disabled={syncingCityId === activeCity.id}
            onClick={() => void handleSyncOpenMeteo()}
            className="bw-glass-subtle ml-auto inline-flex items-center gap-1.5 rounded-2xl px-3 py-1.5 text-xs font-semibold text-[var(--bw-text-secondary)] transition hover:bg-white/65 disabled:opacity-60 dark:hover:bg-slate-800/60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${syncingCityId === activeCity.id ? 'animate-spin' : ''}`}
            />
            <span>
              {syncingCityId === activeCity.id ? 'Syncing…' : 'Sync Open-Meteo'}
            </span>
          </button>
        </nav>

        {syncNotice && (
          <div
            role="status"
            className="bw-glass-subtle mt-3 rounded-2xl px-4 py-2 text-xs text-[var(--bw-text-secondary)]"
          >
            {syncNotice}
          </div>
        )}

        {/* Hero Atmospheric Conditions Card */}
        <section aria-label="Current Weather Conditions" className="mt-4 py-3 sm:py-5">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--bw-hero-muted)]">
                <span>
                  {activeCity.region}, {activeCity.country}
                </span>
                <span>·</span>
                <span>{activeCity.localTimeLabel}</span>
                <span className="rounded-full bg-white/35 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide dark:bg-slate-900/40">
                  {activeCity.dataSource === 'open-meteo' ? 'Live Open-Meteo' : 'Offline Snapshot'}
                </span>
              </div>

              <div className="mt-2 flex items-center gap-4">
                <WeatherConditionIcon
                  condition={activeCity.condition}
                  className="h-16 w-16 shrink-0 drop-shadow"
                />
                <div>
                  <div className="flex items-baseline gap-3">
                    <span className="bw-tabular text-6xl font-light tracking-tight text-[var(--bw-hero-fg)] sm:text-7xl">
                      {formatTempNumber(activeCity.currentTempC, state.units.temp)}
                    </span>
                    <div className="space-y-0.5">
                      <div className="text-lg font-semibold text-[var(--bw-hero-fg)]">
                        {activeCity.name}
                      </div>
                      <div className="text-sm font-medium text-[var(--bw-hero-muted)]">
                        {activeCity.conditionLabel}
                      </div>
                    </div>
                  </div>
                  {todayForecast && (
                    <div className="bw-tabular mt-1 text-xs font-medium text-[var(--bw-hero-muted)]">
                      H {formatTemp(todayForecast.maxTempC, state.units.temp)} · L{' '}
                      {formatTemp(todayForecast.minTempC, state.units.temp)} · Feels like{' '}
                      {formatTemp(activeCity.feelsLikeC, state.units.temp)}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Compact Telemetry Strip */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="bw-glass-card rounded-2xl px-3.5 py-2.5">
                <div className="flex items-center gap-1 text-[11px] text-[var(--bw-text-muted)]">
                  <Droplets className="h-3.5 w-3.5 text-sky-500" />
                  <span>Humidity</span>
                </div>
                <div className="bw-tabular mt-1 text-base font-bold text-[var(--bw-text)]">
                  {activeCity.humidity}%
                </div>
              </div>
              <div className="bw-glass-card rounded-2xl px-3.5 py-2.5">
                <div className="flex items-center gap-1 text-[11px] text-[var(--bw-text-muted)]">
                  <Eye className="h-3.5 w-3.5 text-indigo-400" />
                  <span>Visibility</span>
                </div>
                <div className="bw-tabular mt-1 text-base font-bold text-[var(--bw-text)]">
                  {activeCity.visibilityKm} km
                </div>
              </div>
              <div className="bw-glass-card rounded-2xl px-3.5 py-2.5">
                <div className="flex items-center gap-1 text-[11px] text-[var(--bw-text-muted)]">
                  <Gauge className="h-3.5 w-3.5 text-emerald-500" />
                  <span>Pressure</span>
                </div>
                <div className="bw-tabular mt-1 text-base font-bold text-[var(--bw-text)]">
                  {formatPressure(activeCity.pressureHpa, state.units.pressure)}
                </div>
              </div>
              <div className="bw-glass-card rounded-2xl px-3.5 py-2.5">
                <div className="flex items-center gap-1 text-[11px] text-[var(--bw-text-muted)]">
                  <Thermometer className="h-3.5 w-3.5 text-amber-500" />
                  <span>Dew Point</span>
                </div>
                <div className="bw-tabular mt-1 text-base font-bold text-[var(--bw-text)]">
                  {formatTemp(activeCity.dewPointC, state.units.temp)}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Main Meteorological Dashboard */}
        <main className="mt-2 space-y-5 pb-12">
          <HourlyForecastChart hourly={activeCity.hourly} units={state.units} />

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.05fr_1.35fr]">
            <DailyForecastCard daily={activeCity.daily} units={state.units} />
            <AtmosphericMetricsGrid city={activeCity} units={state.units} />
          </div>

          <AlertsAndPlansPanel
            city={activeCity}
            cityPlans={cityPlans}
            manualChecklist={state.manualPackingChecklist}
            onAcknowledgeAlert={handleAcknowledgeAlert}
            onTogglePlanGearItem={handleTogglePlanGearItem}
            onDeletePlan={handleDeletePlan}
            onToggleManualItem={handleToggleManualItem}
            onAddManualItem={handleAddManualItem}
            onRemoveManualItem={handleRemoveManualItem}
            onOpenAiPlanner={() => setAiDrawerOpen(true)}
          />
        </main>
      </div>

      {/* On-Demand AI Outdoor & Weather Planner Drawer */}
      {aiDrawerOpen && (
        <AiPlannerDrawer
          city={activeCity}
          units={state.units}
          onClose={() => setAiDrawerOpen(false)}
          onSavePlan={handleSaveAiPlan}
        />
      )}

      {/* Add Custom Location Modal */}
      {addCityOpen && (
        <AddCityModal
          existingNames={state.cities.map((c) => c.name)}
          onAddCity={handleAddCity}
          onClose={() => setAddCityOpen(false)}
        />
      )}

      {/* JSON & CSV Weather Archive Modal */}
      {archiveOpen && (
        <ArchiveModal
          state={state}
          activeCity={activeCity}
          onImportState={(next) => setState(next)}
          onImportCsvNotice={(headline) => setSyncNotice(headline)}
          onClose={() => setArchiveOpen(false)}
        />
      )}
    </div>
  );
}
