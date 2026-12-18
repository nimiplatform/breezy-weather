import { useMemo, useState } from 'react';
import { Droplets, Wind } from 'lucide-react';
import {
  convertTemp,
  formatTemp,
  formatTempNumber,
  formatWind,
} from '@/core/weather';
import type { HourlyPoint, UnitPrefs } from '@/core/types';

interface HourlyForecastChartProps {
  readonly hourly: readonly HourlyPoint[];
  readonly units: UnitPrefs;
}

function buildSmoothSplinePath(points: ReadonlyArray<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function HourlyForecastChart({ hourly, units }: HourlyForecastChartProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const safeIdx = Math.min(selectedIdx, Math.max(0, hourly.length - 1));
  const selected = hourly[safeIdx];

  const chart = useMemo(() => {
    const width = 880;
    const height = 220;
    const padLeft = 36;
    const padRight = 24;
    const tempTop = 30;
    const tempBottom = 128;
    const precipBaseY = 186;
    const precipMaxHeight = 40;

    const temps = hourly.map((h) => convertTemp(h.tempC, units.temp));
    const minT = Math.min(...temps);
    const maxT = Math.max(...temps);
    const span = Math.max(2, maxT - minT);

    const stepX =
      hourly.length > 1 ? (width - padLeft - padRight) / (hourly.length - 1) : 0;

    const nodes = hourly.map((h, i) => {
      const val = convertTemp(h.tempC, units.temp);
      const norm = (val - minT) / span;
      const x = padLeft + i * stepX;
      const y = tempBottom - norm * (tempBottom - tempTop);
      const barH = (Math.max(0, Math.min(100, h.precipProb)) / 100) * precipMaxHeight;
      return { x, y, barH, point: h, idx: i };
    });

    const linePath = buildSmoothSplinePath(nodes);
    const areaPath =
      nodes.length > 0
        ? `${linePath} L ${nodes[nodes.length - 1].x.toFixed(1)} ${tempBottom} L ${nodes[0].x.toFixed(1)} ${tempBottom} Z`
        : '';

    return {
      width,
      height,
      tempTop,
      tempBottom,
      precipBaseY,
      nodes,
      linePath,
      areaPath,
    };
  }, [hourly, units.temp]);

  return (
    <section
      aria-label="24-Hour Temperature and Precipitation Forecast"
      className="bw-glass-card rounded-3xl p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-[var(--bw-text)]">
            24-Hour Temperature &amp; Precipitation Curve
          </h2>
          <p className="mt-0.5 text-xs text-[var(--bw-text-muted)]">
            Click any hour along the spline to inspect temperature, rainfall chance, wind, and UV.
          </p>
        </div>

        {selected && (
          <div className="bw-glass-subtle flex flex-wrap items-center gap-3 rounded-2xl px-3.5 py-2 text-xs">
            <span className="font-semibold text-[var(--bw-text)]">{selected.hourLabel}</span>
            <span className="bw-tabular font-bold text-[var(--bw-accent-strong)]">
              {formatTemp(selected.tempC, units.temp)}
            </span>
            <span className="bw-tabular text-[var(--bw-text-secondary)]">
              Feels {formatTemp(selected.feelsLikeC, units.temp)}
            </span>
            <span className="bw-tabular inline-flex items-center gap-1 text-sky-600 dark:text-sky-300">
              <Droplets className="h-3.5 w-3.5" />
              {selected.precipProb}% ({selected.precipMm.toFixed(1)} mm)
            </span>
            <span className="bw-tabular inline-flex items-center gap-1 text-[var(--bw-text-secondary)]">
              <Wind className="h-3.5 w-3.5" />
              {formatWind(selected.windKmh, units.wind)}
            </span>
            <span className="bw-tabular text-[var(--bw-text-muted)]">
              UV {selected.uvIndex.toFixed(1)}
            </span>
          </div>
        )}
      </div>

      <div className="mt-4 overflow-x-auto pb-1">
        <svg
          data-testid="bw-hourly-svg"
          viewBox={`0 0 ${chart.width} ${chart.height}`}
          role="img"
          aria-label="24-hour temperature spline and precipitation probability chart"
          className="h-56 w-full min-w-[640px] select-none"
        >
          <defs>
            <linearGradient id="bw-temp-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--bw-accent)" stopOpacity="0.34" />
              <stop offset="100%" stopColor="var(--bw-accent)" stopOpacity="0.02" />
            </linearGradient>
            <linearGradient id="bw-precip-bar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#0284C7" stopOpacity="0.45" />
            </linearGradient>
          </defs>

          {/* Subtle horizontal guide lines */}
          {[chart.tempTop, (chart.tempTop + chart.tempBottom) / 2, chart.tempBottom].map(
            (gy, idx) => (
              <line
                key={idx}
                x1="24"
                y1={gy}
                x2={chart.width - 16}
                y2={gy}
                stroke="currentColor"
                strokeOpacity="0.1"
                strokeDasharray="3 5"
              />
            ),
          )}

          {/* Precipitation baseline */}
          <line
            x1="24"
            y1={chart.precipBaseY}
            x2={chart.width - 16}
            y2={chart.precipBaseY}
            stroke="currentColor"
            strokeOpacity="0.14"
          />

          {/* Temperature Area & Smooth Spline */}
          <path d={chart.areaPath} fill="url(#bw-temp-fill)" />
          <path
            d={chart.linePath}
            fill="none"
            stroke="var(--bw-accent)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Per-Hour Bars, Interactive Targets, Dots & Labels */}
          {chart.nodes.map((node) => {
            const isSelected = node.idx === safeIdx;
            const showTempLabel = isSelected || node.idx % 3 === 0;
            const showHourLabel = isSelected || node.idx % 3 === 0;

            return (
              <g
                key={node.idx}
                onClick={() => setSelectedIdx(node.idx)}
                className="cursor-pointer"
              >
                {/* Invisible generous click target */}
                <rect
                  x={node.x - 16}
                  y={0}
                  width={32}
                  height={chart.height}
                  fill="transparent"
                />

                {/* Active vertical crosshair */}
                {isSelected && (
                  <line
                    x1={node.x}
                    y1={chart.tempTop - 6}
                    x2={node.x}
                    y2={chart.precipBaseY}
                    stroke="var(--bw-accent)"
                    strokeOpacity="0.45"
                    strokeWidth="1.5"
                    strokeDasharray="3 3"
                  />
                )}

                {/* Precipitation probability bar */}
                <rect
                  x={node.x - 7}
                  y={chart.precipBaseY - Math.max(3, node.barH)}
                  width={14}
                  height={Math.max(3, node.barH)}
                  rx={4}
                  fill="url(#bw-precip-bar)"
                  fillOpacity={node.point.precipProb >= 20 ? 0.9 : 0.35}
                />

                {/* Rain probability % text above notable rain bars */}
                {(node.point.precipProb >= 25 || isSelected) && (
                  <text
                    x={node.x}
                    y={chart.precipBaseY - Math.max(3, node.barH) - 4}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="600"
                    fill="#0284C7"
                    className="dark:fill-sky-300"
                  >
                    {node.point.precipProb}%
                  </text>
                )}

                {/* Spline vertex dot */}
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={isSelected ? 5.5 : 2.6}
                  fill={isSelected ? '#FFFFFF' : 'var(--bw-accent)'}
                  stroke="var(--bw-accent)"
                  strokeWidth={isSelected ? 2.5 : 0}
                />

                {/* Temperature value callout */}
                {showTempLabel && (
                  <text
                    x={node.x}
                    y={node.y - 10}
                    textAnchor="middle"
                    fontSize={isSelected ? '11.5' : '10.5'}
                    fontWeight={isSelected ? '700' : '600'}
                    fill="var(--bw-text)"
                  >
                    {formatTempNumber(node.point.tempC, units.temp)}
                  </text>
                )}

                {/* Hour label */}
                {showHourLabel && (
                  <text
                    x={node.x}
                    y={chart.height - 8}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight={isSelected ? '700' : '500'}
                    fill={isSelected ? 'var(--bw-text)' : 'var(--bw-text-muted)'}
                  >
                    {node.point.hourLabel}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}
