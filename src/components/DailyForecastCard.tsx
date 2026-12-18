import { useState } from 'react';
import { ChevronDown, ChevronUp, Droplets, Sun, Wind } from 'lucide-react';
import { formatTempNumber, formatWind } from '@/core/weather';
import type { DailyForecast, UnitPrefs } from '@/core/types';
import { WeatherConditionIcon } from './WeatherIcons';

interface DailyForecastCardProps {
  readonly daily: readonly DailyForecast[];
  readonly units: UnitPrefs;
}

export function DailyForecastCard({ daily, units }: DailyForecastCardProps) {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(0);

  const weekMin = Math.min(...daily.map((d) => d.minTempC));
  const weekMax = Math.max(...daily.map((d) => d.maxTempC));
  const totalSpan = Math.max(1, weekMax - weekMin);

  return (
    <section aria-label="10-Day Range Bar Forecast" className="bw-glass-card rounded-3xl p-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-[var(--bw-text)]">
            10-Day Temperature Range Forecast
          </h2>
          <p className="mt-0.5 text-xs text-[var(--bw-text-muted)]">
            Normalized weekly thermal bands · click any day for detailed summary.
          </p>
        </div>
        <span className="bw-tabular rounded-full bg-[var(--bw-accent-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--bw-accent-strong)]">
          {formatTempNumber(weekMin, units.temp)} – {formatTempNumber(weekMax, units.temp)}
        </span>
      </div>

      <div className="mt-4 divide-y divide-slate-400/15">
        {daily.map((day, idx) => {
          const leftPct = ((day.minTempC - weekMin) / totalSpan) * 100;
          const widthPct = Math.max(10, ((day.maxTempC - day.minTempC) / totalSpan) * 100);
          const isOpen = expandedIndex === idx;

          return (
            <div key={day.dateIso} className="py-2 first:pt-0 last:pb-0">
              <button
                type="button"
                onClick={() => setExpandedIndex(isOpen ? null : idx)}
                className="grid w-full grid-cols-[64px_32px_52px_38px_1fr_38px_20px] items-center gap-2 rounded-xl px-2 py-1.5 text-left transition hover:bg-white/25 dark:hover:bg-white/5"
              >
                <span className="text-xs font-semibold text-[var(--bw-text)]">
                  {day.dayLabel}
                </span>

                <WeatherConditionIcon condition={day.condition} className="h-6 w-6" />

                <span className="bw-tabular inline-flex items-center gap-0.5 text-[11px] font-medium text-sky-600 dark:text-sky-300">
                  <Droplets className="h-3 w-3" />
                  {day.precipProb}%
                </span>

                <span className="bw-tabular text-right text-xs font-medium text-[var(--bw-text-muted)]">
                  {formatTempNumber(day.minTempC, units.temp)}
                </span>

                {/* Pure SVG Normalized Range Bar */}
                <svg
                  viewBox="0 0 120 10"
                  preserveAspectRatio="none"
                  className="h-2.5 w-full"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id={`bw-day-grad-${idx}`} x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#38BDF8" />
                      <stop offset="55%" stopColor="#FBBF24" />
                      <stop offset="100%" stopColor="#F97316" />
                    </linearGradient>
                  </defs>
                  <rect x="0" y="2" width="120" height="6" rx="3" fill="currentColor" fillOpacity="0.12" />
                  <rect
                    x={(leftPct / 100) * 120}
                    y="1.5"
                    width={Math.min(120 - (leftPct / 100) * 120, (widthPct / 100) * 120)}
                    height="7"
                    rx="3.5"
                    fill={`url(#bw-day-grad-${idx})`}
                  />
                </svg>

                <span className="bw-tabular text-xs font-bold text-[var(--bw-text)]">
                  {formatTempNumber(day.maxTempC, units.temp)}
                </span>

                <span className="text-[var(--bw-text-muted)]">
                  {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </span>
              </button>

              {isOpen && (
                <div className="mt-1.5 rounded-2xl bg-white/35 px-3.5 py-2.5 text-xs text-[var(--bw-text-secondary)] dark:bg-slate-900/35">
                  <p className="leading-relaxed">{day.summary}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] text-[var(--bw-text-muted)]">
                    <span className="bw-tabular inline-flex items-center gap-1">
                      <Droplets className="h-3 w-3 text-sky-500" />
                      Rain {day.precipMm.toFixed(1)} mm · Humidity {day.humidity}%
                    </span>
                    <span className="bw-tabular inline-flex items-center gap-1">
                      <Wind className="h-3 w-3" />
                      Max Wind {formatWind(day.windMaxKmh, units.wind)}
                    </span>
                    <span className="bw-tabular inline-flex items-center gap-1">
                      <Sun className="h-3 w-3 text-amber-500" />
                      Peak UV {day.uvMax.toFixed(1)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
