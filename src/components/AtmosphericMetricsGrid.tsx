import {
  computeDaylightProgress,
  degreesToCompass,
  describeMoonPhase,
  formatPressure,
  formatTemp,
  formatWind,
  getAqiTier,
  getBeaufortDescriptor,
  getPollenLevelLabel,
  getUvTier,
} from '@/core/weather';
import type { LiveWeatherObservation, UnitPrefs } from '@/core/types';

interface AtmosphericMetricsGridProps {
  readonly observation: LiveWeatherObservation;
  readonly units: UnitPrefs;
}

function AirQualityCard({ observation }: { readonly observation: LiveWeatherObservation }) {
  if (!observation.aqi) {
    return (
      <article aria-label="Air Quality Index" className="bw-glass-card rounded-3xl p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[var(--bw-text)]">Air Quality (AQI)</h3>
          <span className="rounded-full bg-slate-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-[var(--bw-text-muted)]">
            Unavailable
          </span>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-[var(--bw-text-muted)]">
          Open-Meteo Air Quality telemetry did not return a US EPA AQI measurement for this sync.
          Try refreshing again shortly.
        </p>
      </article>
    );
  }

  const aqi = observation.aqi;
  const tier = getAqiTier(aqi.aqi);
  const clamped = Math.max(0, Math.min(300, aqi.aqi));
  const ratio = clamped / 300;
  const angleRad = Math.PI * (1 - ratio);
  const needleX = 78 + 56 * Math.cos(angleRad);
  const needleY = 72 - 56 * Math.sin(angleRad);

  const pollutants = [
    { label: 'PM2.5', value: aqi.pm25, unit: 'µg/m³', max: 75 },
    { label: 'PM10', value: aqi.pm10, unit: 'µg/m³', max: 150 },
    { label: 'O₃', value: aqi.o3, unit: 'µg/m³', max: 180 },
    { label: 'NO₂', value: aqi.no2, unit: 'µg/m³', max: 100 },
  ];

  return (
    <article aria-label="Air Quality Index" className="bw-glass-card rounded-3xl p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[var(--bw-text)]">Air Quality (AQI)</h3>
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${tier.badgeClass}`}>
          {tier.level}
        </span>
      </div>

      <div className="mt-3 flex flex-col items-center gap-4 sm:flex-row">
        <svg
          viewBox="0 0 156 92"
          role="img"
          aria-label={`Air Quality Index gauge showing ${aqi.aqi} (${tier.level})`}
          className="h-24 w-40 shrink-0"
        >
          <defs>
            <linearGradient id="bw-aqi-arc" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#22C55E" />
              <stop offset="32%" stopColor="#EAB308" />
              <stop offset="56%" stopColor="#F97316" />
              <stop offset="78%" stopColor="#EF4444" />
              <stop offset="100%" stopColor="#A855F7" />
            </linearGradient>
          </defs>
          <path
            d="M 22 72 A 56 56 0 0 1 134 72"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.14"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <path
            d="M 22 72 A 56 56 0 0 1 134 72"
            fill="none"
            stroke="url(#bw-aqi-arc)"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <circle
            cx={needleX.toFixed(1)}
            cy={needleY.toFixed(1)}
            r="6"
            fill="#FFFFFF"
            stroke={tier.accentHex}
            strokeWidth="3"
          />
          <text
            x="78"
            y="66"
            textAnchor="middle"
            fontSize="24"
            fontWeight="700"
            fill="var(--bw-text)"
            className="bw-tabular"
          >
            {aqi.aqi}
          </text>
          <text
            x="78"
            y="82"
            textAnchor="middle"
            fontSize="10"
            fontWeight="600"
            fill="var(--bw-text-muted)"
          >
            US EPA AQI
          </text>
        </svg>

        <div className="w-full flex-1 space-y-2">
          {pollutants.map((p) => {
            const pct = Math.max(6, Math.min(100, (p.value / p.max) * 100));
            return (
              <div key={p.label} className="space-y-0.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[var(--bw-text-secondary)]">{p.label}</span>
                  <span className="bw-tabular text-[var(--bw-text-muted)]">
                    {p.value} {p.unit}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-500/20">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${pct}%`, backgroundColor: tier.accentHex }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-[var(--bw-text-muted)]">{tier.guidance}</p>
    </article>
  );
}

function UvIndexCard({ observation }: { readonly observation: LiveWeatherObservation }) {
  const tier = getUvTier(observation.uvIndex);
  const peakUv = Math.max(observation.uvIndex, ...observation.hourly.map((h) => h.uvIndex), 1);

  const width = 280;
  const height = 84;
  const points = observation.hourly.map((h, idx) => {
    const x = 14 + (idx / Math.max(1, observation.hourly.length - 1)) * (width - 28);
    const y = 72 - (Math.min(12, h.uvIndex) / 12) * 58;
    return { x, y, uv: h.uvIndex };
  });

  const path = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const area = points.length > 0 ? `${path} L ${points[points.length - 1].x.toFixed(1)} 72 L 14 72 Z` : '';
  const currentPt = points[0];

  return (
    <article aria-label="UV Index Curve" className="bw-glass-card rounded-3xl p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[var(--bw-text)]">UV Index Curve</h3>
        <span
          className="bw-tabular rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white"
          style={{ backgroundColor: tier.accentHex }}
        >
          {observation.uvIndex.toFixed(1)} · {tier.level}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`24-hour UV index curve peaking at ${peakUv.toFixed(1)}`}
        className="mt-3 h-24 w-full"
      >
        <defs>
          <linearGradient id="bw-uv-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={tier.accentHex} stopOpacity="0.45" />
            <stop offset="100%" stopColor={tier.accentHex} stopOpacity="0.03" />
          </linearGradient>
        </defs>
        {[24, 48, 72].map((gy) => (
          <line
            key={gy}
            x1="14"
            y1={gy}
            x2={width - 14}
            y2={gy}
            stroke="currentColor"
            strokeOpacity="0.12"
            strokeDasharray="2 4"
          />
        ))}
        {area && <path d={area} fill="url(#bw-uv-fill)" />}
        {path && (
          <path d={path} fill="none" stroke={tier.accentHex} strokeWidth="2.5" strokeLinecap="round" />
        )}
        {currentPt && (
          <circle
            cx={currentPt.x}
            cy={currentPt.y}
            r="4.5"
            fill="#FFFFFF"
            stroke={tier.accentHex}
            strokeWidth="2.5"
          />
        )}
        <text x="14" y="82" fontSize="9.5" fill="var(--bw-text-muted)">
          Now
        </text>
        <text x={width / 2} y="82" textAnchor="middle" fontSize="9.5" fill="var(--bw-text-muted)">
          Peak {peakUv.toFixed(1)}
        </text>
        <text x={width - 14} y="82" textAnchor="end" fontSize="9.5" fill="var(--bw-text-muted)">
          +24h
        </text>
      </svg>

      <p className="mt-2 text-xs leading-relaxed text-[var(--bw-text-muted)]">{tier.spfAdvice}</p>
    </article>
  );
}

function PollenCard({ observation }: { readonly observation: LiveWeatherObservation }) {
  const { pollen } = observation;
  const categories = [
    { name: 'Tree', level: pollen.tree, color: '#10B981' },
    { name: 'Grass', level: pollen.grass, color: '#84CC16' },
    { name: 'Weed', level: pollen.weed, color: '#F59E0B' },
  ];

  return (
    <article aria-label="Pollen and Allergy Breakdown" className="bw-glass-card rounded-3xl p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[var(--bw-text)]">Pollen (Open-Meteo)</h3>
        <span className="truncate text-[11px] font-medium text-[var(--bw-text-muted)]">
          {pollen.dominantSource}
        </span>
      </div>

      {pollen.available ? (
        <div className="mt-4 space-y-2.5">
          {categories.map((cat) => (
            <div key={cat.name} className="grid grid-cols-[54px_1fr_68px] items-center gap-2.5 text-xs">
              <span className="font-semibold text-[var(--bw-text-secondary)]">{cat.name}</span>
              <div className="grid grid-cols-4 gap-1">
                {[1, 2, 3, 4].map((seg) => (
                  <div
                    key={seg}
                    className="h-2 rounded-full transition"
                    style={{
                      backgroundColor:
                        cat.level >= seg ? cat.color : 'rgba(148, 163, 184, 0.22)',
                    }}
                  />
                ))}
              </div>
              <span className="text-right text-[11px] font-medium text-[var(--bw-text-muted)]">
                {getPollenLevelLabel(cat.level)}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-3 rounded-2xl bg-slate-500/10 px-3 py-2.5 text-xs text-[var(--bw-text-muted)]">
          Pollen counts are not published by Open-Meteo for these coordinates.
        </div>
      )}

      <p className="mt-3 text-xs leading-relaxed text-[var(--bw-text-muted)]">{pollen.advisory}</p>
    </article>
  );
}

function WindCompassCard({
  observation,
  units,
}: {
  readonly observation: LiveWeatherObservation;
  readonly units: UnitPrefs;
}) {
  const compass = degreesToCompass(observation.windDeg);
  const beaufort = getBeaufortDescriptor(observation.windKmh);

  return (
    <article aria-label="Wind Compass Rose" className="bw-glass-card rounded-3xl p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[var(--bw-text)]">Wind Compass</h3>
        <span className="text-[11px] font-semibold text-[var(--bw-accent-strong)]">
          {beaufort}
        </span>
      </div>

      <div className="mt-3 flex items-center gap-4">
        <svg
          viewBox="0 0 120 120"
          role="img"
          aria-label={`Wind compass bearing ${compass} (${observation.windDeg} degrees)`}
          className="h-28 w-28 shrink-0"
        >
          <circle
            cx="60"
            cy="60"
            r="48"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.16"
            strokeWidth="1.5"
          />
          <circle
            cx="60"
            cy="60"
            r="34"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.1"
            strokeDasharray="2 3"
          />
          {Array.from({ length: 16 }, (_, i) => {
            const angle = (i * 22.5 * Math.PI) / 180;
            const inner = i % 4 === 0 ? 41 : 44;
            const x1 = 60 + inner * Math.sin(angle);
            const y1 = 60 - inner * Math.cos(angle);
            const x2 = 60 + 48 * Math.sin(angle);
            const y2 = 60 - 48 * Math.cos(angle);
            return (
              <line
                key={i}
                x1={x1.toFixed(1)}
                y1={y1.toFixed(1)}
                x2={x2.toFixed(1)}
                y2={y2.toFixed(1)}
                stroke="currentColor"
                strokeOpacity={i % 4 === 0 ? 0.5 : 0.22}
                strokeWidth={i % 4 === 0 ? 1.8 : 1}
              />
            );
          })}
          <text x="60" y="18" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--bw-accent-strong)">
            N
          </text>
          <text x="105" y="63" textAnchor="middle" fontSize="9" fontWeight="600" fill="var(--bw-text-muted)">
            E
          </text>
          <text x="60" y="109" textAnchor="middle" fontSize="9" fontWeight="600" fill="var(--bw-text-muted)">
            S
          </text>
          <text x="15" y="63" textAnchor="middle" fontSize="9" fontWeight="600" fill="var(--bw-text-muted)">
            W
          </text>

          <g transform={`rotate(${observation.windDeg} 60 60)`}>
            <line
              x1="60"
              y1="92"
              x2="60"
              y2="29"
              stroke="var(--bw-accent)"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <polygon points="60,22 54,34 66,34" fill="var(--bw-accent)" />
            <circle cx="60" cy="60" r="4" fill="#FFFFFF" stroke="var(--bw-accent)" strokeWidth="2" />
          </g>
        </svg>

        <div className="space-y-2 text-xs">
          <div>
            <div className="text-[11px] text-[var(--bw-text-muted)]">Sustained</div>
            <div className="bw-tabular text-base font-bold text-[var(--bw-text)]">
              {formatWind(observation.windKmh, units.wind)}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
            <div>
              <span className="text-[var(--bw-text-muted)]">Gusts</span>
              <div className="bw-tabular font-semibold text-[var(--bw-text-secondary)]">
                {formatWind(observation.windGustKmh, units.wind)}
              </div>
            </div>
            <div>
              <span className="text-[var(--bw-text-muted)]">Bearing</span>
              <div className="bw-tabular font-semibold text-[var(--bw-text-secondary)]">
                {compass} ({observation.windDeg}°)
              </div>
            </div>
            <div>
              <span className="text-[var(--bw-text-muted)]">Pressure</span>
              <div className="bw-tabular font-semibold text-[var(--bw-text-secondary)]">
                {formatPressure(observation.pressureHpa, units.pressure)}
              </div>
            </div>
            <div>
              <span className="text-[var(--bw-text-muted)]">Dew Point</span>
              <div className="bw-tabular font-semibold text-[var(--bw-text-secondary)]">
                {formatTemp(observation.dewPointC, units.temp)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

function AstronomyArcCard({ observation }: { readonly observation: LiveWeatherObservation }) {
  const daylight = computeDaylightProgress(observation.astronomy);
  const moon = describeMoonPhase(observation.astronomy.moonPhaseFraction);
  const moonLitOffset = Math.cos(observation.astronomy.moonPhaseFraction * Math.PI * 2);

  return (
    <article
      aria-label="Sun and Moon Horizon Arc"
      className="bw-glass-card rounded-3xl p-5 lg:col-span-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[var(--bw-text)]">
            Sun &amp; Moon Horizon Arc
          </h3>
          <p className="mt-0.5 text-xs text-[var(--bw-text-muted)]">
            Daylight {daylight.formattedDaylight} · {daylight.formattedRemaining} · Evening Golden
            Hour {observation.astronomy.goldenHourEvening}
          </p>
        </div>

        <div className="bw-glass-subtle flex items-center gap-2.5 rounded-2xl px-3 py-1.5 text-xs">
          <svg
            viewBox="0 0 32 32"
            role="img"
            aria-label={`Moon phase ${moon.name} (${moon.illumination}% illuminated)`}
            className="h-7 w-7 shrink-0"
          >
            <circle cx="16" cy="16" r="12" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.2" />
            <path
              d="M 16 4 A 12 12 0 0 1 16 28 A 12 12 0 0 1 16 4 Z"
              fill="#F8FAFC"
              fillOpacity={moon.illumination / 100}
            />
            <ellipse
              cx="16"
              cy="16"
              rx={Math.abs(moonLitOffset) * 12}
              ry="12"
              fill={observation.astronomy.moonPhaseFraction < 0.5 ? '#F8FAFC' : '#1E293B'}
              fillOpacity="0.85"
            />
          </svg>
          <div>
            <div className="font-semibold text-[var(--bw-text)]">{moon.name}</div>
            <div className="bw-tabular text-[11px] text-[var(--bw-text-muted)]">
              {moon.illumination}% illuminated
            </div>
          </div>
        </div>
      </div>

      <svg
        data-testid="bw-sun-arc-svg"
        viewBox="0 0 320 132"
        role="img"
        aria-label={`Sun horizon trajectory: sunrise ${observation.astronomy.sunriseTime}, sunset ${observation.astronomy.sunsetTime}, daylight progress ${Math.round(daylight.progress * 100)}%`}
        className="mt-3 h-36 w-full"
      >
        <defs>
          <linearGradient id="bw-sun-glow" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="50%" stopColor="#FDE047" />
            <stop offset="100%" stopColor="#FB7185" />
          </linearGradient>
          <clipPath id="bw-daylight-clip">
            <rect x="0" y="0" width={daylight.sunX} height="104" />
          </clipPath>
        </defs>

        <line
          x1="12"
          y1="104"
          x2="308"
          y2="104"
          stroke="currentColor"
          strokeOpacity="0.22"
          strokeWidth="1.5"
        />
        <path
          d="M 24 104 Q 160 -46 296 104"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.22"
          strokeWidth="2.5"
          strokeDasharray="4 4"
        />
        {daylight.progress > 0 && (
          <path
            d="M 24 104 Q 160 -46 296 104"
            fill="none"
            stroke="url(#bw-sun-glow)"
            strokeWidth="3.5"
            strokeLinecap="round"
            clipPath="url(#bw-daylight-clip)"
          />
        )}
        <circle cx="24" cy="104" r="4" fill="#F59E0B" />
        <circle cx="296" cy="104" r="4" fill="#FB7185" />
        <circle
          cx={daylight.sunX}
          cy={daylight.sunY}
          r={daylight.isDaylight ? 12 : 8}
          fill={daylight.isDaylight ? '#FDE047' : '#818CF8'}
          fillOpacity="0.28"
        />
        <circle
          cx={daylight.sunX}
          cy={daylight.sunY}
          r="6"
          fill={daylight.isDaylight ? '#FACC15' : '#A5B4FC'}
          stroke="#FFFFFF"
          strokeWidth="2"
        />
        <text x="24" y="124" textAnchor="start" fontSize="10.5" fontWeight="600" fill="var(--bw-text)">
          Sunrise {observation.astronomy.sunriseTime}
        </text>
        <text
          x="160"
          y="124"
          textAnchor="middle"
          fontSize="10"
          fontWeight="600"
          fill="var(--bw-text-muted)"
        >
          {Math.round(daylight.progress * 100)}% daylight · Now {observation.astronomy.currentTime}
        </text>
        <text x="296" y="124" textAnchor="end" fontSize="10.5" fontWeight="600" fill="var(--bw-text)">
          Sunset {observation.astronomy.sunsetTime}
        </text>
      </svg>
    </article>
  );
}

export function AtmosphericMetricsGrid({ observation, units }: AtmosphericMetricsGridProps) {
  return (
    <section
      aria-label="Detailed Atmospheric Metrics"
      className="grid grid-cols-1 gap-4 md:grid-cols-2"
    >
      <AirQualityCard observation={observation} />
      <UvIndexCard observation={observation} />
      <PollenCard observation={observation} />
      <WindCompassCard observation={observation} units={units} />
      <AstronomyArcCard observation={observation} />
    </section>
  );
}
