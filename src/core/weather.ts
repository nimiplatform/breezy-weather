import type {
  AirQuality,
  Astronomy,
  BreezyWeatherState,
  CityWeather,
  DailyForecast,
  HourlyPoint,
  PackingChecklistItem,
  PollenProfile,
  PressureUnit,
  SavedTripPlan,
  TempUnit,
  ThemeMode,
  UnitPrefs,
  WeatherAlert,
  WeatherCondition,
  WindUnit,
} from './types';

export const BREEZY_STORAGE_KEY = 'breezy-weather.observatory.v1';
export const BREEZY_STATE_VERSION = 1;

export const DEFAULT_UNITS: UnitPrefs = {
  temp: 'C',
  wind: 'km/h',
  pressure: 'hPa',
};

// ============================================================================
// Unit Conversions & Formatting
// ============================================================================

export function celsiusToFahrenheit(c: number): number {
  return (c * 9) / 5 + 32;
}

export function fahrenheitToCelsius(f: number): number {
  return ((f - 32) * 5) / 9;
}

export function convertTemp(tempC: number, unit: TempUnit): number {
  return unit === 'F' ? celsiusToFahrenheit(tempC) : tempC;
}

export function formatTemp(tempC: number, unit: TempUnit, decimals = 0): string {
  const val = convertTemp(tempC, unit);
  const rounded = decimals === 0 ? Math.round(val) : Number(val.toFixed(decimals));
  return `${rounded}°${unit}`;
}

export function formatTempNumber(tempC: number, unit: TempUnit): string {
  return `${Math.round(convertTemp(tempC, unit))}°`;
}

export function convertWind(kmh: number, unit: WindUnit): number {
  if (unit === 'mph') return kmh * 0.621371;
  if (unit === 'm/s') return kmh / 3.6;
  return kmh;
}

export function formatWind(kmh: number, unit: WindUnit): string {
  const val = convertWind(kmh, unit);
  const formatted = unit === 'm/s' ? val.toFixed(1) : String(Math.round(val));
  return `${formatted} ${unit}`;
}

export function convertPressure(hpa: number, unit: PressureUnit): number {
  if (unit === 'inHg') return hpa * 0.0295299830714;
  return hpa;
}

export function formatPressure(hpa: number, unit: PressureUnit): string {
  const val = convertPressure(hpa, unit);
  return unit === 'inHg' ? `${val.toFixed(2)} inHg` : `${Math.round(val)} hPa`;
}

const COMPASS_POINTS = [
  'N',
  'NNE',
  'NE',
  'ENE',
  'E',
  'ESE',
  'SE',
  'SSE',
  'S',
  'SSW',
  'SW',
  'WSW',
  'W',
  'WNW',
  'NW',
  'NNW',
] as const;

export function degreesToCompass(deg: number): string {
  const normalized = ((deg % 360) + 360) % 360;
  const idx = Math.round(normalized / 22.5) % 16;
  return COMPASS_POINTS[idx];
}

export function getBeaufortDescriptor(kmh: number): string {
  if (kmh < 2) return 'Calm';
  if (kmh < 12) return 'Light Breeze';
  if (kmh < 20) return 'Gentle Breeze';
  if (kmh < 29) return 'Moderate Breeze';
  if (kmh < 39) return 'Fresh Breeze';
  if (kmh < 50) return 'Strong Breeze';
  if (kmh < 62) return 'Near Gale';
  return 'Gale Force';
}

// ============================================================================
// Health Tiering: AQI, UV Index & Pollen
// ============================================================================

export interface AqiTier {
  readonly level:
    | 'Good'
    | 'Moderate'
    | 'Sensitive'
    | 'Unhealthy'
    | 'Very Unhealthy'
    | 'Hazardous';
  readonly accentHex: string;
  readonly badgeClass: string;
  readonly guidance: string;
}

export function getAqiTier(aqi: number): AqiTier {
  const clamped = Math.max(0, Math.round(aqi));
  if (clamped <= 50) {
    return {
      level: 'Good',
      accentHex: '#22C55E',
      badgeClass: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-200',
      guidance: 'Crisp, clean air — ideal for prolonged outdoor activity and natural ventilation.',
    };
  }
  if (clamped <= 100) {
    return {
      level: 'Moderate',
      accentHex: '#EAB308',
      badgeClass: 'bg-amber-500/20 text-amber-800 dark:text-amber-200',
      guidance: 'Acceptable air quality; unusually sensitive individuals should pace intense effort.',
    };
  }
  if (clamped <= 150) {
    return {
      level: 'Sensitive',
      accentHex: '#F97316',
      badgeClass: 'bg-orange-500/20 text-orange-800 dark:text-orange-200',
      guidance: 'Sensitive groups should shorten heavy outdoor exertion during peak traffic hours.',
    };
  }
  if (clamped <= 200) {
    return {
      level: 'Unhealthy',
      accentHex: '#EF4444',
      badgeClass: 'bg-rose-500/20 text-rose-800 dark:text-rose-200',
      guidance: 'Limit strenuous outdoor workouts; consider a well-fitted particle mask.',
    };
  }
  if (clamped <= 300) {
    return {
      level: 'Very Unhealthy',
      accentHex: '#A855F7',
      badgeClass: 'bg-purple-500/20 text-purple-800 dark:text-purple-200',
      guidance: 'Health alert: move exercise indoors and run HEPA air filtration.',
    };
  }
  return {
    level: 'Hazardous',
    accentHex: '#991B1B',
    badgeClass: 'bg-red-800/30 text-red-900 dark:text-red-200',
    guidance: 'Avoid outdoor exposure; keep windows sealed and monitor local advisories.',
  };
}

export interface UvTier {
  readonly level: 'Low' | 'Moderate' | 'High' | 'Very High' | 'Extreme';
  readonly accentHex: string;
  readonly spfAdvice: string;
}

export function getUvTier(uvIndex: number): UvTier {
  const uv = Math.max(0, uvIndex);
  if (uv < 3) {
    return {
      level: 'Low',
      accentHex: '#22C55E',
      spfAdvice: 'Minimal sun risk; sunglasses helpful on bright or reflective surfaces.',
    };
  }
  if (uv < 6) {
    return {
      level: 'Moderate',
      accentHex: '#EAB308',
      spfAdvice: 'Wear SPF 30+ sunscreen and a hat if outdoors around midday.',
    };
  }
  if (uv < 8) {
    return {
      level: 'High',
      accentHex: '#F97316',
      spfAdvice: 'SPF 30–50+, UV-blocking eyewear, and shade between 11:00 and 15:00.',
    };
  }
  if (uv < 11) {
    return {
      level: 'Very High',
      accentHex: '#EF4444',
      spfAdvice: 'High burn risk — reapply broad-spectrum SPF 50+ every 2 hours and seek shade.',
    };
  }
  return {
    level: 'Extreme',
    accentHex: '#A855F7',
    spfAdvice: 'Avoid direct midday exposure; protective UPF clothing and shade essential.',
  };
}

export function getPollenLevelLabel(level: number): string {
  const rounded = Math.max(0, Math.min(4, Math.round(level)));
  const labels = ['None', 'Low', 'Moderate', 'High', 'Very High'] as const;
  return labels[rounded];
}

// ============================================================================
// Astronomy: Sun Horizon Arc & Lunar Phase Math
// ============================================================================

export function parseTimeToMinutes(hhmm: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return 0;
  const h = Math.max(0, Math.min(23, Number.parseInt(match[1], 10)));
  const m = Math.max(0, Math.min(59, Number.parseInt(match[2], 10)));
  return h * 60 + m;
}

export function formatMinutesAsDuration(totalMinutes: number): string {
  const clamped = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export interface DaylightProgress {
  readonly progress: number;
  readonly isDaylight: boolean;
  readonly daylightMinutes: number;
  readonly elapsedMinutes: number;
  readonly remainingMinutes: number;
  readonly formattedDaylight: string;
  readonly formattedRemaining: string;
  readonly sunX: number;
  readonly sunY: number;
}

/**
 * Computes solar progress along the horizon arc in SVG coordinate space
 * (horizon at y = 104, arc spanning x = 24..296, peak at y = 26).
 */
export function computeDaylightProgress(astronomy: Astronomy): DaylightProgress {
  const rise = parseTimeToMinutes(astronomy.sunriseTime);
  const set = parseTimeToMinutes(astronomy.sunsetTime);
  const now = parseTimeToMinutes(astronomy.currentTime);
  const daylightMinutes = Math.max(1, set - rise);
  const isDaylight = now >= rise && now <= set;
  const rawProgress = (now - rise) / daylightMinutes;
  const progress = Math.max(0, Math.min(1, rawProgress));
  const elapsedMinutes = isDaylight ? now - rise : now > set ? daylightMinutes : 0;
  const remainingMinutes = isDaylight ? Math.max(0, set - now) : 0;

  const startX = 24;
  const endX = 296;
  const horizonY = 104;
  const arcHeight = 76;

  const sunX = Number((startX + (endX - startX) * progress).toFixed(2));
  const elevation = isDaylight ? Math.sin(progress * Math.PI) : -0.14;
  const sunY = Number((horizonY - elevation * arcHeight).toFixed(2));

  return {
    progress: Number(progress.toFixed(4)),
    isDaylight,
    daylightMinutes,
    elapsedMinutes,
    remainingMinutes,
    formattedDaylight: formatMinutesAsDuration(daylightMinutes),
    formattedRemaining: isDaylight
      ? `${formatMinutesAsDuration(remainingMinutes)} left`
      : now < rise
        ? `Sunrise in ${formatMinutesAsDuration(rise - now)}`
        : 'After sunset',
    sunX,
    sunY,
  };
}

export function describeMoonPhase(fraction: number): {
  readonly name: string;
  readonly illumination: number;
} {
  const f = ((fraction % 1) + 1) % 1;
  const illumination = Math.round(((1 - Math.cos(f * Math.PI * 2)) / 2) * 100);
  if (f < 0.04 || f >= 0.96) return { name: 'New Moon', illumination };
  if (f < 0.21) return { name: 'Waxing Crescent', illumination };
  if (f < 0.29) return { name: 'First Quarter', illumination };
  if (f < 0.46) return { name: 'Waxing Gibbous', illumination };
  if (f < 0.54) return { name: 'Full Moon', illumination };
  if (f < 0.71) return { name: 'Waning Gibbous', illumination };
  if (f < 0.79) return { name: 'Last Quarter', illumination };
  return { name: 'Waning Crescent', illumination };
}

// ============================================================================
// Deterministic 24-Hour & 10-Day Generators + 5 Preloaded Cities
// ============================================================================

const WEEKDAY_NAMES = ['Today', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed'];

function build24Hourly(spec: {
  readonly startHour: number;
  readonly baseMinC: number;
  readonly baseMaxC: number;
  readonly baseHumidity: number;
  readonly baseWindKmh: number;
  readonly windDeg: number;
  readonly uvPeak: number;
  readonly rainHours: readonly number[];
  readonly rainIntensity: number;
  readonly dayCondition: WeatherCondition;
  readonly nightCondition: WeatherCondition;
}): HourlyPoint[] {
  const points: HourlyPoint[] = [];
  for (let i = 0; i < 24; i += 1) {
    const hour24 = (spec.startHour + i) % 24;
    const hourLabel = i === 0 ? 'Now' : `${String(hour24).padStart(2, '0')}:00`;
    // Diurnal temperature curve peaking around 15:00 and troughing around 05:00
    const diurnal = Math.sin(((hour24 - 9) / 24) * Math.PI * 2);
    const midpoint = (spec.baseMinC + spec.baseMaxC) / 2;
    const amp = (spec.baseMaxC - spec.baseMinC) / 2;
    const tempC = Number((midpoint + diurnal * amp).toFixed(1));

    const isRainHour = spec.rainHours.includes(hour24);
    const adjacentRain =
      spec.rainHours.includes((hour24 + 1) % 24) || spec.rainHours.includes((hour24 + 23) % 24);
    const precipProb = isRainHour
      ? Math.min(95, Math.round(spec.rainIntensity))
      : adjacentRain
        ? Math.min(60, Math.round(spec.rainIntensity * 0.45))
        : Math.max(4, Math.round(spec.rainIntensity * 0.12));
    const precipMm = isRainHour
      ? Number(((spec.rainIntensity / 25) * 1.4).toFixed(1))
      : adjacentRain && spec.rainIntensity >= 50
        ? 0.3
        : 0;

    const windKmh = Math.max(
      3,
      Math.round(spec.baseWindKmh + Math.sin((hour24 / 24) * Math.PI * 2) * 5 + (isRainHour ? 6 : 0)),
    );
    const humidity = Math.max(
      28,
      Math.min(
        98,
        Math.round(spec.baseHumidity - diurnal * 10 + (isRainHour ? 12 : 0)),
      ),
    );
    const solarWeight = hour24 >= 6 && hour24 <= 18 ? Math.sin(((hour24 - 6) / 12) * Math.PI) : 0;
    const cloudPenalty = isRainHour ? 0.35 : spec.dayCondition === 'cloudy' ? 0.55 : 1;
    const uvIndex = Number((spec.uvPeak * solarWeight * cloudPenalty).toFixed(1));
    const feelsLikeC = Number(
      (tempC - (windKmh > 18 ? (windKmh - 15) * 0.1 : 0) + (humidity > 72 && tempC > 22 ? 1.4 : 0)).toFixed(1),
    );

    const isNightHour = hour24 < 6 || hour24 >= 19;
    const condition: WeatherCondition = isRainHour
      ? spec.baseMaxC <= 1
        ? 'snow'
        : 'rain'
      : isNightHour
        ? spec.nightCondition
        : spec.dayCondition;

    points.push({
      hour24,
      hourLabel,
      tempC,
      feelsLikeC,
      precipProb,
      precipMm,
      windKmh,
      windDeg: (spec.windDeg + i * 5) % 360,
      humidity,
      uvIndex,
      condition,
    });
  }
  return points;
}

function build10Daily(
  specs: ReadonlyArray<{
    readonly dateIso: string;
    readonly condition: WeatherCondition;
    readonly conditionLabel: string;
    readonly minTempC: number;
    readonly maxTempC: number;
    readonly precipProb: number;
    readonly precipMm: number;
    readonly uvMax: number;
    readonly windMaxKmh: number;
    readonly humidity: number;
    readonly summary: string;
  }>,
): DailyForecast[] {
  return specs.map((item, idx) => ({
    dayLabel: WEEKDAY_NAMES[idx] ?? `D+${idx}`,
    ...item,
  }));
}

export function createPreloadedCities(): CityWeather[] {
  const syncStamp = '2026-04-12T06:00:00Z';

  const tokyo: CityWeather = {
    id: 'city-tokyo',
    name: 'Tokyo',
    region: 'Kanto',
    country: 'Japan',
    latitude: 35.6762,
    longitude: 139.6503,
    timezone: 'Asia/Tokyo',
    localTimeLabel: '14:30 JST',
    isNight: false,
    condition: 'clear-day',
    conditionLabel: 'Serene Clear Sky',
    currentTempC: 22,
    feelsLikeC: 21.5,
    dewPointC: 11,
    humidity: 48,
    pressureHpa: 1018,
    visibilityKm: 18,
    cloudCover: 12,
    windKmh: 14,
    windGustKmh: 22,
    windDeg: 145,
    uvIndex: 6.4,
    aqi: { aqi: 32, pm25: 7.8, pm10: 15.2, o3: 54, no2: 19, so2: 4, co: 240 },
    pollen: {
      tree: 3,
      grass: 1,
      weed: 1,
      mold: 1,
      dominantSource: 'Japanese Cedar & Cypress',
      advisory: 'High afternoon cedar pollen in parks; wraparound sunglasses recommended.',
    },
    astronomy: {
      sunriseTime: '05:14',
      sunsetTime: '18:12',
      currentTime: '14:30',
      goldenHourMorning: '05:14 – 06:02',
      goldenHourEvening: '17:20 – 18:12',
      moonPhaseFraction: 0.34,
      moonIllumination: 74,
      moonPhaseName: 'Waxing Gibbous',
    },
    hourly: build24Hourly({
      startHour: 14,
      baseMinC: 13,
      baseMaxC: 23,
      baseHumidity: 52,
      baseWindKmh: 13,
      windDeg: 145,
      uvPeak: 7.5,
      rainHours: [],
      rainIntensity: 10,
      dayCondition: 'clear-day',
      nightCondition: 'clear-night',
    }),
    daily: build10Daily([
      { dateIso: '2026-04-12', condition: 'clear-day', conditionLabel: 'Clear', minTempC: 13, maxTempC: 23, precipProb: 8, precipMm: 0, uvMax: 7.5, windMaxKmh: 18, humidity: 48, summary: 'Crisp blue skies with warm late-afternoon golden light along Tokyo Bay.' },
      { dateIso: '2026-04-13', condition: 'partly-cloudy', conditionLabel: 'Partly Cloudy', minTempC: 14, maxTempC: 21, precipProb: 20, precipMm: 0, uvMax: 6.5, windMaxKmh: 21, humidity: 54, summary: 'Filtered sunshine with soft high cirrus clouds.' },
      { dateIso: '2026-04-14', condition: 'rain', conditionLabel: 'Spring Showers', minTempC: 12, maxTempC: 17, precipProb: 78, precipMm: 11.4, uvMax: 3.1, windMaxKmh: 28, humidity: 82, summary: 'Steady mid-day rain clearing toward late evening.' },
      { dateIso: '2026-04-15', condition: 'clear-day', conditionLabel: 'Bright & Clear', minTempC: 11, maxTempC: 22, precipProb: 5, precipMm: 0, uvMax: 8.0, windMaxKmh: 16, humidity: 42, summary: 'Post-front visibility exceeding 20 km; Mount Fuji likely visible at dawn.' },
      { dateIso: '2026-04-16', condition: 'clear-day', conditionLabel: 'Warm Sunshine', minTempC: 14, maxTempC: 24, precipProb: 10, precipMm: 0, uvMax: 8.2, windMaxKmh: 15, humidity: 46, summary: 'Mild breeze and pleasant evening temperatures.' },
      { dateIso: '2026-04-17', condition: 'partly-cloudy', conditionLabel: 'Mild Clouds', minTempC: 15, maxTempC: 22, precipProb: 25, precipMm: 0.4, uvMax: 6.0, windMaxKmh: 19, humidity: 59, summary: 'Increasing afternoon cloud decks with light coastal breeze.' },
      { dateIso: '2026-04-18', condition: 'cloudy', conditionLabel: 'Overcast', minTempC: 14, maxTempC: 19, precipProb: 40, precipMm: 1.2, uvMax: 4.2, windMaxKmh: 22, humidity: 68, summary: 'Cool gray ceiling with occasional light mist.' },
      { dateIso: '2026-04-19', condition: 'rain', conditionLabel: 'Light Rain', minTempC: 13, maxTempC: 18, precipProb: 70, precipMm: 7.5, uvMax: 3.4, windMaxKmh: 24, humidity: 79, summary: 'Intermittent passing rain bands through afternoon.' },
      { dateIso: '2026-04-20', condition: 'clear-day', conditionLabel: 'Sunny', minTempC: 12, maxTempC: 23, precipProb: 12, precipMm: 0, uvMax: 7.9, windMaxKmh: 17, humidity: 47, summary: 'Fresh dry northwest airflow restoring sunny skies.' },
      { dateIso: '2026-04-21', condition: 'clear-day', conditionLabel: 'Clear & Mild', minTempC: 14, maxTempC: 25, precipProb: 8, precipMm: 0, uvMax: 8.4, windMaxKmh: 14, humidity: 45, summary: 'Warmest afternoon of the week with tranquil evening air.' },
    ]),
    alerts: [
      {
        id: 'alert-tokyo-pollen',
        severity: 'advisory',
        title: 'Seasonal Cedar Pollen Advisory',
        headline: 'Elevated airborne cedar pollen expected between 12:00 and 16:30 under dry SE breeze.',
        effectiveWindow: 'Today 11:00 – 17:30 JST',
        source: 'Kanto Atmospheric Observatory',
        acknowledged: false,
      },
    ],
    dataSource: 'offline-observatory',
    lastSyncedIso: syncStamp,
  };

  const sanFrancisco: CityWeather = {
    id: 'city-san-francisco',
    name: 'San Francisco',
    region: 'California',
    country: 'United States',
    latitude: 37.7749,
    longitude: -122.4194,
    timezone: 'America/Los_Angeles',
    localTimeLabel: '11:15 PDT',
    isNight: false,
    condition: 'partly-cloudy',
    conditionLabel: 'Coastal Marine Layer',
    currentTempC: 16,
    feelsLikeC: 14.2,
    dewPointC: 10,
    humidity: 68,
    pressureHpa: 1015,
    visibilityKm: 13,
    cloudCover: 46,
    windKmh: 26,
    windGustKmh: 38,
    windDeg: 295,
    uvIndex: 5.2,
    aqi: { aqi: 24, pm25: 5.6, pm10: 12.1, o3: 44, no2: 11, so2: 2, co: 190 },
    pollen: {
      tree: 2,
      grass: 2,
      weed: 1,
      mold: 2,
      dominantSource: 'Bay Area Oak & Coastal Grass',
      advisory: 'Moderate morning pollen; onshore Pacific breeze clears particulates by afternoon.',
    },
    astronomy: {
      sunriseTime: '06:38',
      sunsetTime: '19:43',
      currentTime: '11:15',
      goldenHourMorning: '06:38 – 07:24',
      goldenHourEvening: '18:54 – 19:43',
      moonPhaseFraction: 0.34,
      moonIllumination: 74,
      moonPhaseName: 'Waxing Gibbous',
    },
    hourly: build24Hourly({
      startHour: 11,
      baseMinC: 10,
      baseMaxC: 18,
      baseHumidity: 70,
      baseWindKmh: 24,
      windDeg: 295,
      uvPeak: 6.8,
      rainHours: [],
      rainIntensity: 18,
      dayCondition: 'partly-cloudy',
      nightCondition: 'fog',
    }),
    daily: build10Daily([
      { dateIso: '2026-04-12', condition: 'partly-cloudy', conditionLabel: 'Partly Cloudy', minTempC: 10, maxTempC: 18, precipProb: 14, precipMm: 0, uvMax: 6.8, windMaxKmh: 34, humidity: 68, summary: 'Morning coastal fog peeling back to bright bayside sunshine with breezy WNW gusts.' },
      { dateIso: '2026-04-13', condition: 'clear-day', conditionLabel: 'Mostly Sunny', minTempC: 11, maxTempC: 20, precipProb: 8, precipMm: 0, uvMax: 7.4, windMaxKmh: 26, humidity: 60, summary: 'Warmer inland neighborhoods; crisp breeze near Crissy Field.' },
      { dateIso: '2026-04-14', condition: 'fog', conditionLabel: 'Coastal Fog', minTempC: 10, maxTempC: 16, precipProb: 22, precipMm: 0.2, uvMax: 5.1, windMaxKmh: 31, humidity: 81, summary: 'Persistent marine deck across Outer Sunset and Golden Gate.' },
      { dateIso: '2026-04-15', condition: 'partly-cloudy', conditionLabel: 'Sun & Breeze', minTempC: 10, maxTempC: 17, precipProb: 15, precipMm: 0, uvMax: 6.4, windMaxKmh: 29, humidity: 67, summary: 'Classic afternoon clearing with crisp bay air.' },
      { dateIso: '2026-04-16', condition: 'rain', conditionLabel: 'Pacific Shower', minTempC: 9, maxTempC: 14, precipProb: 66, precipMm: 6.2, uvMax: 3.5, windMaxKmh: 36, humidity: 85, summary: 'Passing Pacific trough brings morning showers and cool gusts.' },
      { dateIso: '2026-04-17', condition: 'clear-day', conditionLabel: 'Crystal Clear', minTempC: 9, maxTempC: 18, precipProb: 10, precipMm: 0, uvMax: 7.6, windMaxKmh: 22, humidity: 55, summary: 'Washed-clean air and vibrant sunset clarity.' },
      { dateIso: '2026-04-18', condition: 'clear-day', conditionLabel: 'Sunny', minTempC: 11, maxTempC: 21, precipProb: 5, precipMm: 0, uvMax: 7.9, windMaxKmh: 19, humidity: 52, summary: 'Light offshore drift warms the waterfront into the low 20s.' },
      { dateIso: '2026-04-19', condition: 'partly-cloudy', conditionLabel: 'Mild Breeze', minTempC: 11, maxTempC: 19, precipProb: 12, precipMm: 0, uvMax: 7.0, windMaxKmh: 25, humidity: 63, summary: 'Balanced temperatures and gentle evening marine mist.' },
      { dateIso: '2026-04-20', condition: 'cloudy', conditionLabel: 'Marine Deck', minTempC: 10, maxTempC: 16, precipProb: 28, precipMm: 0.5, uvMax: 4.8, windMaxKmh: 30, humidity: 77, summary: 'Cool coastal drizzle possible near ocean bluffs.' },
      { dateIso: '2026-04-21', condition: 'partly-cloudy', conditionLabel: 'Clearing', minTempC: 10, maxTempC: 18, precipProb: 14, precipMm: 0, uvMax: 6.9, windMaxKmh: 24, humidity: 66, summary: 'Morning clouds lifting into a pleasant bright afternoon.' },
    ]),
    alerts: [
      {
        id: 'alert-sf-wind',
        severity: 'advisory',
        title: 'Golden Gate Wind & Marine Layer Advisory',
        headline: 'WNW gusts up to 38 km/h along exposed headlands and bridge decks after 14:00.',
        effectiveWindow: 'Today 13:00 – 20:00 PDT',
        source: 'Bay Coastal Forecast Desk',
        acknowledged: false,
      },
    ],
    dataSource: 'offline-observatory',
    lastSyncedIso: syncStamp,
  };

  const zurich: CityWeather = {
    id: 'city-zurich',
    name: 'Zurich',
    region: 'Zurich',
    country: 'Switzerland',
    latitude: 47.3769,
    longitude: 8.5417,
    timezone: 'Europe/Zurich',
    localTimeLabel: '13:45 CEST',
    isNight: false,
    condition: 'rain',
    conditionLabel: 'Passing Alpine Rain',
    currentTempC: 12,
    feelsLikeC: 10.4,
    dewPointC: 9.5,
    humidity: 84,
    pressureHpa: 1006,
    visibilityKm: 7.5,
    cloudCover: 88,
    windKmh: 19,
    windGustKmh: 31,
    windDeg: 245,
    uvIndex: 2.1,
    aqi: { aqi: 19, pm25: 4.5, pm10: 8.9, o3: 39, no2: 14, so2: 2, co: 170 },
    pollen: {
      tree: 1,
      grass: 1,
      weed: 0,
      mold: 2,
      dominantSource: 'Birch (Rain-Suppressed)',
      advisory: 'Rainfall is actively washing tree pollen out of the air; damp mold spores slightly elevated.',
    },
    astronomy: {
      sunriseTime: '06:41',
      sunsetTime: '20:11',
      currentTime: '13:45',
      goldenHourMorning: '06:41 – 07:32',
      goldenHourEvening: '19:16 – 20:11',
      moonPhaseFraction: 0.34,
      moonIllumination: 74,
      moonPhaseName: 'Waxing Gibbous',
    },
    hourly: build24Hourly({
      startHour: 13,
      baseMinC: 7,
      baseMaxC: 14,
      baseHumidity: 80,
      baseWindKmh: 18,
      windDeg: 245,
      uvPeak: 4.6,
      rainHours: [13, 14, 15, 22, 23],
      rainIntensity: 82,
      dayCondition: 'cloudy',
      nightCondition: 'cloudy',
    }),
    daily: build10Daily([
      { dateIso: '2026-04-12', condition: 'rain', conditionLabel: 'Showers', minTempC: 7, maxTempC: 14, precipProb: 82, precipMm: 9.6, uvMax: 2.6, windMaxKmh: 28, humidity: 84, summary: 'Afternoon rain tapering to a dry twilight promenade window along Lake Zurich.' },
      { dateIso: '2026-04-13', condition: 'cloudy', conditionLabel: 'Cloudy', minTempC: 6, maxTempC: 13, precipProb: 35, precipMm: 1.1, uvMax: 3.8, windMaxKmh: 20, humidity: 74, summary: 'Overcast morning with occasional sun breaks near Uetliberg.' },
      { dateIso: '2026-04-14', condition: 'partly-cloudy', conditionLabel: 'Bright Intervals', minTempC: 5, maxTempC: 16, precipProb: 18, precipMm: 0, uvMax: 5.8, windMaxKmh: 15, humidity: 62, summary: 'Crisp dawn and pleasant sunny breaks all afternoon.' },
      { dateIso: '2026-04-15', condition: 'clear-day', conditionLabel: 'Alpine Clear', minTempC: 6, maxTempC: 19, precipProb: 10, precipMm: 0, uvMax: 6.5, windMaxKmh: 12, humidity: 54, summary: 'Clear views of snow-capped Glarus Alps with mild warmth.' },
      { dateIso: '2026-04-16', condition: 'clear-day', conditionLabel: 'Sunny & Mild', minTempC: 8, maxTempC: 20, precipProb: 12, precipMm: 0, uvMax: 6.7, windMaxKmh: 14, humidity: 56, summary: 'Ideal cycling and lakeside weather.' },
      { dateIso: '2026-04-17', condition: 'rain', conditionLabel: 'Evening Rain', minTempC: 7, maxTempC: 15, precipProb: 74, precipMm: 8.2, uvMax: 3.2, windMaxKmh: 26, humidity: 81, summary: 'Dry morning followed by steady late-day rain.' },
      { dateIso: '2026-04-18', condition: 'rain', conditionLabel: 'Cool Rain', minTempC: 5, maxTempC: 11, precipProb: 80, precipMm: 12.5, uvMax: 2.0, windMaxKmh: 30, humidity: 88, summary: 'Fresh snow above 1,600 m; chilly rain in the city.' },
      { dateIso: '2026-04-19', condition: 'partly-cloudy', conditionLabel: 'Clearing', minTempC: 4, maxTempC: 14, precipProb: 25, precipMm: 0.5, uvMax: 5.5, windMaxKmh: 17, humidity: 66, summary: 'Crisp air with bright afternoon sunshine.' },
      { dateIso: '2026-04-20', condition: 'clear-day', conditionLabel: 'Clear', minTempC: 6, maxTempC: 17, precipProb: 10, precipMm: 0, uvMax: 6.4, windMaxKmh: 13, humidity: 58, summary: 'Calm dry ridge bringing bright spring warmth.' },
      { dateIso: '2026-04-21', condition: 'partly-cloudy', conditionLabel: 'Fair', minTempC: 8, maxTempC: 18, precipProb: 20, precipMm: 0, uvMax: 6.1, windMaxKmh: 16, humidity: 61, summary: 'Scattered cumulus clouds with mild breeze.' },
    ]),
    alerts: [
      {
        id: 'alert-zurich-rain',
        severity: 'watch',
        title: 'Moderate Rainfall & Slippery Paths Watch',
        headline: 'Brief 8–12 mm rainfall pulse through 16:00; dry break expected between 17:00 and 20:30.',
        effectiveWindow: 'Today 12:30 – 16:30 CEST',
        source: 'Swiss Plateau Meteo Desk',
        acknowledged: false,
      },
    ],
    dataSource: 'offline-observatory',
    lastSyncedIso: syncStamp,
  };

  const reykjavik: CityWeather = {
    id: 'city-reykjavik',
    name: 'Reykjavik',
    region: 'Capital Region',
    country: 'Iceland',
    latitude: 64.1466,
    longitude: -21.9426,
    timezone: 'Atlantic/Reykjavik',
    localTimeLabel: '22:10 GMT',
    isNight: true,
    condition: 'clear-night',
    conditionLabel: 'Crisp Aurora Sky',
    currentTempC: 4,
    feelsLikeC: -0.8,
    dewPointC: -1.5,
    humidity: 67,
    pressureHpa: 1002,
    visibilityKm: 24,
    cloudCover: 14,
    windKmh: 34,
    windGustKmh: 48,
    windDeg: 25,
    uvIndex: 0.0,
    aqi: { aqi: 11, pm25: 2.4, pm10: 5.1, o3: 28, no2: 4, so2: 1, co: 120 },
    pollen: {
      tree: 0,
      grass: 0,
      weed: 0,
      mold: 0,
      dominantSource: 'None (Sub-Arctic Clean Air)',
      advisory: 'Negligible airborne pollen — ultra-clean North Atlantic air mass.',
    },
    astronomy: {
      sunriseTime: '06:04',
      sunsetTime: '20:52',
      currentTime: '22:10',
      goldenHourMorning: '06:04 – 07:15',
      goldenHourEvening: '19:35 – 20:52',
      moonPhaseFraction: 0.66,
      moonIllumination: 77,
      moonPhaseName: 'Waning Gibbous',
    },
    hourly: build24Hourly({
      startHour: 22,
      baseMinC: 1,
      baseMaxC: 7,
      baseHumidity: 69,
      baseWindKmh: 31,
      windDeg: 25,
      uvPeak: 2.4,
      rainHours: [7, 8],
      rainIntensity: 45,
      dayCondition: 'partly-cloudy',
      nightCondition: 'clear-night',
    }),
    daily: build10Daily([
      { dateIso: '2026-04-12', condition: 'clear-night', conditionLabel: 'Clear & Brisk', minTempC: 1, maxTempC: 7, precipProb: 18, precipMm: 0.2, uvMax: 2.4, windMaxKmh: 44, humidity: 67, summary: 'Clear dark twilight windows with strong NNE wind chill along the waterfront.' },
      { dateIso: '2026-04-13', condition: 'partly-cloudy', conditionLabel: 'Brisk Sunbreaks', minTempC: 0, maxTempC: 6, precipProb: 28, precipMm: 0.6, uvMax: 2.6, windMaxKmh: 36, humidity: 70, summary: 'Bright low-angle sunshine interrupted by brisk coastal gusts.' },
      { dateIso: '2026-04-14', condition: 'snow', conditionLabel: 'Wintry Flurries', minTempC: -2, maxTempC: 3, precipProb: 64, precipMm: 3.8, uvMax: 1.8, windMaxKmh: 41, humidity: 82, summary: 'Passing sleet and light snow showers; icy boardwalks early.' },
      { dateIso: '2026-04-15', condition: 'clear-day', conditionLabel: 'Crisp & Sunny', minTempC: -1, maxTempC: 6, precipProb: 12, precipMm: 0, uvMax: 2.9, windMaxKmh: 22, humidity: 61, summary: 'Calm blue skies and calm harbor water.' },
      { dateIso: '2026-04-16', condition: 'cloudy', conditionLabel: 'Overcast', minTempC: 2, maxTempC: 7, precipProb: 42, precipMm: 1.5, uvMax: 1.9, windMaxKmh: 33, humidity: 78, summary: 'Milder Atlantic inflow thickening the cloud deck.' },
      { dateIso: '2026-04-17', condition: 'rain', conditionLabel: 'Windy Rain', minTempC: 3, maxTempC: 8, precipProb: 78, precipMm: 9.0, uvMax: 1.4, windMaxKmh: 48, humidity: 87, summary: 'Driving rain and strong gusts; waterproof shell required.' },
      { dateIso: '2026-04-18', condition: 'partly-cloudy', conditionLabel: 'Clearing', minTempC: 1, maxTempC: 7, precipProb: 30, precipMm: 0.8, uvMax: 2.5, windMaxKmh: 29, humidity: 72, summary: 'Showers easing into bright late-day sky.' },
      { dateIso: '2026-04-19', condition: 'clear-day', conditionLabel: 'Bright', minTempC: 0, maxTempC: 6, precipProb: 14, precipMm: 0, uvMax: 2.8, windMaxKmh: 21, humidity: 64, summary: 'Clear crisp visibility across Faxaflói Bay.' },
      { dateIso: '2026-04-20', condition: 'partly-cloudy', conditionLabel: 'Fair', minTempC: 2, maxTempC: 8, precipProb: 22, precipMm: 0, uvMax: 2.7, windMaxKmh: 25, humidity: 68, summary: 'Mild spring chill with extended evening twilight.' },
      { dateIso: '2026-04-21', condition: 'cloudy', conditionLabel: 'Breezy Clouds', minTempC: 2, maxTempC: 7, precipProb: 38, precipMm: 1.2, uvMax: 2.0, windMaxKmh: 32, humidity: 76, summary: 'High clouds building ahead of a weak offshore front.' },
    ]),
    alerts: [
      {
        id: 'alert-reykjavik-gale',
        severity: 'warning',
        title: 'North Atlantic Strong Breeze & Wind-Chill Warning',
        headline: 'Exposed gusts to 48 km/h drive wind chill near -1°C; clear sky ideal for aurora viewing if dressed warmly.',
        effectiveWindow: 'Tonight 20:00 – 04:00 GMT',
        source: 'North Atlantic Meteorological Watch',
        acknowledged: false,
      },
    ],
    dataSource: 'offline-observatory',
    lastSyncedIso: syncStamp,
  };

  const shanghai: CityWeather = {
    id: 'city-shanghai',
    name: 'Shanghai',
    region: 'Yangtze Delta',
    country: 'China',
    latitude: 31.2304,
    longitude: 121.4737,
    timezone: 'Asia/Shanghai',
    localTimeLabel: '15:20 CST',
    isNight: false,
    condition: 'cloudy',
    conditionLabel: 'Warm Overcast Haze',
    currentTempC: 25,
    feelsLikeC: 26.8,
    dewPointC: 19,
    humidity: 74,
    pressureHpa: 1011,
    visibilityKm: 9.5,
    cloudCover: 78,
    windKmh: 16,
    windGustKmh: 25,
    windDeg: 110,
    uvIndex: 4.5,
    aqi: { aqi: 78, pm25: 24.8, pm10: 46.2, o3: 92, no2: 34, so2: 8, co: 420 },
    pollen: {
      tree: 2,
      grass: 2,
      weed: 1,
      mold: 3,
      dominantSource: 'London Plane Tree & Humid Mold',
      advisory: 'Moderate plane-tree fluff and humid delta spores; breathable light layers advised.',
    },
    astronomy: {
      sunriseTime: '05:27',
      sunsetTime: '18:21',
      currentTime: '15:20',
      goldenHourMorning: '05:27 – 06:12',
      goldenHourEvening: '17:32 – 18:21',
      moonPhaseFraction: 0.34,
      moonIllumination: 74,
      moonPhaseName: 'Waxing Gibbous',
    },
    hourly: build24Hourly({
      startHour: 15,
      baseMinC: 17,
      baseMaxC: 26,
      baseHumidity: 74,
      baseWindKmh: 16,
      windDeg: 110,
      uvPeak: 6.2,
      rainHours: [20, 21],
      rainIntensity: 58,
      dayCondition: 'cloudy',
      nightCondition: 'cloudy',
    }),
    daily: build10Daily([
      { dateIso: '2026-04-12', condition: 'cloudy', conditionLabel: 'Warm Overcast', minTempC: 17, maxTempC: 26, precipProb: 45, precipMm: 2.1, uvMax: 5.4, windMaxKmh: 24, humidity: 74, summary: 'Humid overcast afternoon with brief light evening drizzle near the Bund.' },
      { dateIso: '2026-04-13', condition: 'rain', conditionLabel: 'Passing Rain', minTempC: 16, maxTempC: 22, precipProb: 72, precipMm: 10.4, uvMax: 3.1, windMaxKmh: 26, humidity: 84, summary: 'Refreshing rain showers scrubbing regional particulate haze.' },
      { dateIso: '2026-04-14', condition: 'partly-cloudy', conditionLabel: 'Bright & Fresh', minTempC: 14, maxTempC: 23, precipProb: 15, precipMm: 0, uvMax: 7.2, windMaxKmh: 18, humidity: 58, summary: 'Improved air quality and comfortable sunshine.' },
      { dateIso: '2026-04-15', condition: 'clear-day', conditionLabel: 'Clear', minTempC: 15, maxTempC: 25, precipProb: 10, precipMm: 0, uvMax: 8.1, windMaxKmh: 15, humidity: 53, summary: 'Sunny, dry spring warmth.' },
      { dateIso: '2026-04-16', condition: 'partly-cloudy', conditionLabel: 'Partly Cloudy', minTempC: 17, maxTempC: 26, precipProb: 22, precipMm: 0, uvMax: 7.5, windMaxKmh: 19, humidity: 64, summary: 'Warm easterly breeze off the East China Sea.' },
      { dateIso: '2026-04-17', condition: 'cloudy', conditionLabel: 'Humid Clouds', minTempC: 18, maxTempC: 24, precipProb: 40, precipMm: 1.6, uvMax: 4.9, windMaxKmh: 21, humidity: 76, summary: 'Muggy cloud cover with subtle dusk mist.' },
      { dateIso: '2026-04-18', condition: 'thunder', conditionLabel: 'PM Storm', minTempC: 17, maxTempC: 25, precipProb: 82, precipMm: 18.5, uvMax: 4.1, windMaxKmh: 36, humidity: 86, summary: 'Warm morning followed by convective afternoon thunderstorm.' },
      { dateIso: '2026-04-19', condition: 'clear-day', conditionLabel: 'Clear & Cool', minTempC: 13, maxTempC: 21, precipProb: 12, precipMm: 0, uvMax: 7.8, windMaxKmh: 20, humidity: 50, summary: 'Crisp post-storm clarity and clean air.' },
      { dateIso: '2026-04-20', condition: 'clear-day', conditionLabel: 'Sunny', minTempC: 14, maxTempC: 23, precipProb: 8, precipMm: 0, uvMax: 8.2, windMaxKmh: 14, humidity: 52, summary: 'Pleasant afternoon warmth and calm evening.' },
      { dateIso: '2026-04-21', condition: 'partly-cloudy', conditionLabel: 'Fair', minTempC: 16, maxTempC: 25, precipProb: 18, precipMm: 0, uvMax: 7.4, windMaxKmh: 17, humidity: 60, summary: 'Light clouds drifting in toward sunset.' },
    ]),
    alerts: [],
    dataSource: 'offline-observatory',
    lastSyncedIso: syncStamp,
  };

  return [tokyo, sanFrancisco, zurich, reykjavik, shanghai];
}

export function createStarterPackingChecklist(): PackingChecklistItem[] {
  return [
    { id: 'pack-1', text: 'Packable wind-resistant shell jacket', checked: true, category: 'layers' },
    { id: 'pack-2', text: 'Broad-spectrum SPF 30+ sunscreen & sunglasses', checked: false, category: 'safety' },
    { id: 'pack-3', text: 'Compact umbrella & microfiber lens cloth', checked: false, category: 'gear' },
    { id: 'pack-4', text: 'Refillable insulated water bottle (500 ml)', checked: true, category: 'gear' },
  ];
}

export function createStarterPlans(): SavedTripPlan[] {
  return [
    {
      id: 'plan-starter-tokyo',
      cityId: 'city-tokyo',
      cityName: 'Tokyo',
      planTitle: 'Sumida Riverside Sunset Stroll',
      bestWindow: '17:15 – 18:30 JST (Dry Golden Hour)',
      weatherSummary: 'Clear 20°C tapering to 17°C with light 12 km/h SE breeze and 0% rain.',
      clothingLayers: ['Breathable cotton shirt', 'Light cardigan or unlined overshirt'],
      gearChecklist: [
        { id: 'sg-1', text: 'Sunglasses for cedar pollen & low sun glare', checked: true, category: 'safety' },
        { id: 'sg-2', text: '35mm / wide prime lens for sunset skyline', checked: false, category: 'gear' },
      ],
      cautions: ['Moderate-to-high cedar pollen near riverside parks before 17:00.'],
      createdAtIso: '2026-04-12T06:00:00Z',
      source: 'manual',
    },
  ];
}

export function createStarterState(): BreezyWeatherState {
  return {
    version: BREEZY_STATE_VERSION,
    activeCityId: 'city-tokyo',
    units: { ...DEFAULT_UNITS },
    themeMode: 'auto',
    cities: createPreloadedCities(),
    savedPlans: createStarterPlans(),
    manualPackingChecklist: createStarterPackingChecklist(),
  };
}

// ============================================================================
// Offline Presets & Deterministic Custom City Generator
// ============================================================================

export interface OfflineCityPreset {
  readonly name: string;
  readonly region: string;
  readonly country: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly timezone: string;
}

export const OFFLINE_CITY_PRESETS: readonly OfflineCityPreset[] = [
  { name: 'London', region: 'Greater London', country: 'United Kingdom', latitude: 51.5072, longitude: -0.1276, timezone: 'Europe/London' },
  { name: 'New York', region: 'New York', country: 'United States', latitude: 40.7128, longitude: -74.006, timezone: 'America/New_York' },
  { name: 'Sydney', region: 'New South Wales', country: 'Australia', latitude: -33.8688, longitude: 151.2093, timezone: 'Australia/Sydney' },
  { name: 'Kyoto', region: 'Kansai', country: 'Japan', latitude: 35.0116, longitude: 135.7681, timezone: 'Asia/Tokyo' },
  { name: 'Vancouver', region: 'British Columbia', country: 'Canada', latitude: 49.2827, longitude: -123.1207, timezone: 'America/Vancouver' },
  { name: 'Singapore', region: 'Central', country: 'Singapore', latitude: 1.3521, longitude: 103.8198, timezone: 'Asia/Singapore' },
  { name: 'Oslo', region: 'Eastern Norway', country: 'Norway', latitude: 59.9139, longitude: 10.7522, timezone: 'Europe/Oslo' },
];

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function createCustomCityWeather(input: {
  readonly name: string;
  readonly region?: string;
  readonly country?: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly timezone?: string;
}): CityWeather {
  const cleanName = input.name.trim() || 'Custom Station';
  const lat = Math.max(-90, Math.min(90, Number.isFinite(input.latitude) ? input.latitude : 35));
  const lon = Math.max(-180, Math.min(180, Number.isFinite(input.longitude) ? input.longitude : 0));
  const seed = hashSeed(`${cleanName}:${lat.toFixed(2)}:${lon.toFixed(2)}`);

  // Latitude-grounded baseline temperature so tropical cities stay warm and polar cities cool
  const absLat = Math.abs(lat);
  const baseMidC = Math.round(28 - absLat * 0.38 + ((seed % 7) - 3));
  const baseMinC = baseMidC - 5;
  const baseMaxC = baseMidC + 5;

  const conditionPool: readonly WeatherCondition[] = [
    'clear-day',
    'partly-cloudy',
    'cloudy',
    'rain',
    'clear-night',
  ];
  const condition = conditionPool[seed % conditionPool.length];
  const conditionLabels: Record<WeatherCondition, string> = {
    'clear-day': 'Clear Daylight',
    'clear-night': 'Starlit Clear Night',
    'partly-cloudy': 'Scattered Clouds',
    cloudy: 'Soft Overcast',
    rain: 'Passing Rain',
    snow: 'Light Snow',
    fog: 'Coastal Mist',
    thunder: 'Thunderstorms',
  };

  const humidity = 45 + (seed % 40);
  const windKmh = 8 + (seed % 24);
  const windDeg = (seed * 37) % 360;
  const aqiVal = 16 + (seed % 64);
  const uvPeak = Math.max(2, Math.min(10, Number((9 - absLat * 0.1).toFixed(1))));
  const isNight = condition === 'clear-night';
  const currentTempC = isNight ? baseMinC + 2 : baseMaxC - 1;
  const rainHours = condition === 'rain' ? [13, 14, 15, 19] : [];

  const hourly = build24Hourly({
    startHour: isNight ? 21 : 13,
    baseMinC,
    baseMaxC,
    baseHumidity: humidity,
    baseWindKmh: windKmh,
    windDeg,
    uvPeak,
    rainHours,
    rainIntensity: condition === 'rain' ? 76 : 22,
    dayCondition: isNight ? 'partly-cloudy' : condition,
    nightCondition: 'clear-night',
  });

  const daily = build10Daily(
    Array.from({ length: 10 }, (_, idx) => {
      const shift = ((seed + idx * 3) % 5) - 2;
      const dCond = idx === 0 ? condition : conditionPool[(seed + idx) % 4];
      const dMin = baseMinC + shift;
      const dMax = baseMaxC + shift;
      return {
        dateIso: `2026-04-${String(12 + idx).padStart(2, '0')}`,
        condition: dCond,
        conditionLabel: conditionLabels[dCond],
        minTempC: dMin,
        maxTempC: dMax,
        precipProb: dCond === 'rain' ? 74 : dCond === 'cloudy' ? 35 : 14,
        precipMm: dCond === 'rain' ? 6.4 : 0,
        uvMax: uvPeak,
        windMaxKmh: windKmh + 6,
        humidity,
        summary: `${conditionLabels[dCond]} with highs near ${dMax}°C and lows around ${dMin}°C.`,
      };
    }),
  );

  const slug = cleanName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return {
    id: `city-${slug || 'station'}-${seed % 10000}`,
    name: cleanName,
    region: input.region?.trim() || `${lat.toFixed(1)}°, ${lon.toFixed(1)}°`,
    country: input.country?.trim() || 'Custom Location',
    latitude: Number(lat.toFixed(4)),
    longitude: Number(lon.toFixed(4)),
    timezone: input.timezone?.trim() || 'UTC',
    localTimeLabel: isNight ? '21:15 Local' : '13:15 Local',
    isNight,
    condition,
    conditionLabel: conditionLabels[condition],
    currentTempC,
    feelsLikeC: Number((currentTempC - (windKmh > 20 ? 1.5 : 0)).toFixed(1)),
    dewPointC: Math.round(currentTempC - (100 - humidity) / 5),
    humidity,
    pressureHpa: 1008 + (seed % 16),
    visibilityKm: condition === 'rain' ? 8 : 16,
    cloudCover: condition === 'clear-day' || condition === 'clear-night' ? 14 : 65,
    windKmh,
    windGustKmh: windKmh + 10,
    windDeg,
    uvIndex: isNight ? 0 : Number((uvPeak * 0.8).toFixed(1)),
    aqi: {
      aqi: aqiVal,
      pm25: Number((aqiVal * 0.24).toFixed(1)),
      pm10: Number((aqiVal * 0.48).toFixed(1)),
      o3: Math.round(35 + (seed % 45)),
      no2: Math.round(8 + (seed % 22)),
      so2: 3,
      co: 210,
    },
    pollen: {
      tree: (seed % 3) + 1,
      grass: seed % 3,
      weed: seed % 2,
      mold: (seed + 1) % 3,
      dominantSource: 'Regional Tree & Meadow Flora',
      advisory: 'Offline deterministic observatory estimate; click Sync Open-Meteo for live readings.',
    },
    astronomy: {
      sunriseTime: '06:12',
      sunsetTime: '19:08',
      currentTime: isNight ? '21:15' : '13:15',
      goldenHourMorning: '06:12 – 07:00',
      goldenHourEvening: '18:18 – 19:08',
      moonPhaseFraction: 0.34,
      moonIllumination: 74,
      moonPhaseName: 'Waxing Gibbous',
    },
    hourly,
    daily,
    alerts: [],
    dataSource: 'offline-observatory',
    lastSyncedIso: new Date().toISOString(),
  };
}

// ============================================================================
// Optional Zero-Key Live Open-Meteo Sync (User-Initiated Only)
// ============================================================================

export function mapWmoCodeToCondition(
  wmoCode: number,
  isDay: boolean,
): { readonly condition: WeatherCondition; readonly label: string } {
  if (wmoCode === 0) {
    return { condition: isDay ? 'clear-day' : 'clear-night', label: isDay ? 'Clear Sky' : 'Clear Night' };
  }
  if (wmoCode === 1 || wmoCode === 2) {
    return { condition: 'partly-cloudy', label: 'Partly Cloudy' };
  }
  if (wmoCode === 3) {
    return { condition: 'cloudy', label: 'Overcast' };
  }
  if (wmoCode === 45 || wmoCode === 48) {
    return { condition: 'fog', label: 'Fog & Mist' };
  }
  if ((wmoCode >= 51 && wmoCode <= 67) || (wmoCode >= 80 && wmoCode <= 82)) {
    return { condition: 'rain', label: wmoCode >= 63 ? 'Moderate Rain' : 'Light Rain' };
  }
  if ((wmoCode >= 71 && wmoCode <= 77) || wmoCode === 85 || wmoCode === 86) {
    return { condition: 'snow', label: 'Snow Showers' };
  }
  if (wmoCode >= 95) {
    return { condition: 'thunder', label: 'Thunderstorm' };
  }
  return { condition: isDay ? 'partly-cloudy' : 'clear-night', label: 'Fair' };
}

export async function fetchOpenMeteoCityUpdate(
  city: CityWeather,
  fetchImpl: typeof fetch = fetch,
): Promise<CityWeather> {
  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${city.latitude}&longitude=${city.longitude}` +
    '&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m' +
    '&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_direction_10m,relative_humidity_2m,uv_index' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max' +
    '&forecast_days=10&timezone=auto';

  const aqiUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${city.latitude}&longitude=${city.longitude}` +
    '&current=us_aqi,pm2_5,pm10,ozone,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide&timezone=auto';

  const [forecastRes, aqiRes] = await Promise.all([
    fetchImpl(forecastUrl),
    fetchImpl(aqiUrl).catch(() => null),
  ]);

  if (!forecastRes.ok) {
    throw new Error(`Open-Meteo returned HTTP ${forecastRes.status}`);
  }

  const fData = (await forecastRes.json()) as {
    timezone?: string;
    current?: {
      time?: string;
      temperature_2m?: number;
      relative_humidity_2m?: number;
      apparent_temperature?: number;
      is_day?: number;
      weather_code?: number;
      cloud_cover?: number;
      surface_pressure?: number;
      wind_speed_10m?: number;
      wind_direction_10m?: number;
      wind_gusts_10m?: number;
    };
    hourly?: {
      time?: string[];
      temperature_2m?: number[];
      apparent_temperature?: number[];
      precipitation_probability?: number[];
      precipitation?: number[];
      weather_code?: number[];
      wind_speed_10m?: number[];
      wind_direction_10m?: number[];
      relative_humidity_2m?: number[];
      uv_index?: number[];
    };
    daily?: {
      time?: string[];
      weather_code?: number[];
      temperature_2m_max?: number[];
      temperature_2m_min?: number[];
      sunrise?: string[];
      sunset?: string[];
      uv_index_max?: number[];
      precipitation_sum?: number[];
      precipitation_probability_max?: number[];
      wind_speed_10m_max?: number[];
    };
  };

  let nextAqi: AirQuality = city.aqi;
  if (aqiRes && aqiRes.ok) {
    const aData = (await aqiRes.json()) as {
      current?: {
        us_aqi?: number;
        pm2_5?: number;
        pm10?: number;
        ozone?: number;
        nitrogen_dioxide?: number;
        sulphur_dioxide?: number;
        carbon_monoxide?: number;
      };
    };
    if (aData.current && typeof aData.current.us_aqi === 'number') {
      nextAqi = {
        aqi: Math.round(aData.current.us_aqi),
        pm25: Number((aData.current.pm2_5 ?? city.aqi.pm25).toFixed(1)),
        pm10: Number((aData.current.pm10 ?? city.aqi.pm10).toFixed(1)),
        o3: Math.round(aData.current.ozone ?? city.aqi.o3),
        no2: Math.round(aData.current.nitrogen_dioxide ?? city.aqi.no2),
        so2: Math.round(aData.current.sulphur_dioxide ?? city.aqi.so2),
        co: Math.round(aData.current.carbon_monoxide ?? city.aqi.co),
      };
    }
  }

  const cur = fData.current;
  const isDay = (cur?.is_day ?? 1) === 1;
  const mapped = mapWmoCodeToCondition(cur?.weather_code ?? 0, isDay);
  const currentTimeStr = cur?.time?.slice(11, 16) || city.astronomy.currentTime;

  const hTimes = fData.hourly?.time ?? [];
  const startIdx = Math.max(
    0,
    hTimes.findIndex((t) => (cur?.time ? t >= cur.time.slice(0, 13) : true)),
  );
  const nextHourly: HourlyPoint[] =
    hTimes.length >= 24
      ? Array.from({ length: 24 }, (_, offset) => {
          const i = Math.min(hTimes.length - 1, startIdx + offset);
          const hh = Number.parseInt(hTimes[i]?.slice(11, 13) ?? '0', 10) || 0;
          const hMapped = mapWmoCodeToCondition(
            fData.hourly?.weather_code?.[i] ?? 0,
            hh >= 6 && hh < 19,
          );
          return {
            hour24: hh,
            hourLabel: offset === 0 ? 'Now' : `${String(hh).padStart(2, '0')}:00`,
            tempC: Number((fData.hourly?.temperature_2m?.[i] ?? city.currentTempC).toFixed(1)),
            feelsLikeC: Number(
              (fData.hourly?.apparent_temperature?.[i] ?? city.feelsLikeC).toFixed(1),
            ),
            precipProb: Math.round(fData.hourly?.precipitation_probability?.[i] ?? 0),
            precipMm: Number((fData.hourly?.precipitation?.[i] ?? 0).toFixed(1)),
            windKmh: Math.round(fData.hourly?.wind_speed_10m?.[i] ?? city.windKmh),
            windDeg: Math.round(fData.hourly?.wind_direction_10m?.[i] ?? city.windDeg),
            humidity: Math.round(fData.hourly?.relative_humidity_2m?.[i] ?? city.humidity),
            uvIndex: Number((fData.hourly?.uv_index?.[i] ?? 0).toFixed(1)),
            condition: hMapped.condition,
          };
        })
      : [...city.hourly];

  const dTimes = fData.daily?.time ?? [];
  const nextDaily: DailyForecast[] =
    dTimes.length > 0
      ? dTimes.slice(0, 10).map((dateIso, i) => {
          const dMapped = mapWmoCodeToCondition(fData.daily?.weather_code?.[i] ?? 0, true);
          const weekday =
            i === 0
              ? 'Today'
              : new Date(`${dateIso}T12:00:00Z`).toLocaleDateString('en-US', {
                  weekday: 'short',
                  timeZone: 'UTC',
                });
          const minC = Math.round(fData.daily?.temperature_2m_min?.[i] ?? 10);
          const maxC = Math.round(fData.daily?.temperature_2m_max?.[i] ?? 20);
          return {
            dayLabel: weekday,
            dateIso,
            condition: dMapped.condition,
            conditionLabel: dMapped.label,
            minTempC: minC,
            maxTempC: maxC,
            precipProb: Math.round(fData.daily?.precipitation_probability_max?.[i] ?? 0),
            precipMm: Number((fData.daily?.precipitation_sum?.[i] ?? 0).toFixed(1)),
            uvMax: Number((fData.daily?.uv_index_max?.[i] ?? 4).toFixed(1)),
            windMaxKmh: Math.round(fData.daily?.wind_speed_10m_max?.[i] ?? 18),
            humidity: city.humidity,
            summary: `${dMapped.label} (${minC}°C – ${maxC}°C) via live Open-Meteo observation.`,
          };
        })
      : [...city.daily];

  const sunriseIso = fData.daily?.sunrise?.[0];
  const sunsetIso = fData.daily?.sunset?.[0];
  const sunriseTime = sunriseIso ? sunriseIso.slice(11, 16) : city.astronomy.sunriseTime;
  const sunsetTime = sunsetIso ? sunsetIso.slice(11, 16) : city.astronomy.sunsetTime;

  return {
    ...city,
    timezone: fData.timezone || city.timezone,
    localTimeLabel: `${currentTimeStr} Live`,
    isNight: !isDay,
    condition: mapped.condition,
    conditionLabel: mapped.label,
    currentTempC: Number((cur?.temperature_2m ?? city.currentTempC).toFixed(1)),
    feelsLikeC: Number((cur?.apparent_temperature ?? city.feelsLikeC).toFixed(1)),
    humidity: Math.round(cur?.relative_humidity_2m ?? city.humidity),
    pressureHpa: Math.round(cur?.surface_pressure ?? city.pressureHpa),
    cloudCover: Math.round(cur?.cloud_cover ?? city.cloudCover),
    windKmh: Math.round(cur?.wind_speed_10m ?? city.windKmh),
    windGustKmh: Math.round(cur?.wind_gusts_10m ?? city.windGustKmh),
    windDeg: Math.round(cur?.wind_direction_10m ?? city.windDeg),
    uvIndex: nextHourly[0]?.uvIndex ?? city.uvIndex,
    aqi: nextAqi,
    astronomy: {
      ...city.astronomy,
      sunriseTime,
      sunsetTime,
      currentTime: currentTimeStr,
    },
    hourly: nextHourly,
    daily: nextDaily,
    dataSource: 'open-meteo',
    lastSyncedIso: new Date().toISOString(),
  };
}

// ============================================================================
// Persistence, JSON Snapshot & CSV Weather Log Export / Import
// ============================================================================

export function loadBreezyState(): BreezyWeatherState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createStarterState();
  }
  try {
    const raw = window.localStorage.getItem(BREEZY_STORAGE_KEY);
    if (!raw) return createStarterState();
    const parsed = validateImportedState(JSON.parse(raw) as unknown);
    return parsed ?? createStarterState();
  } catch {
    return createStarterState();
  }
}

export function saveBreezyState(state: BreezyWeatherState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(BREEZY_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode restrictions cleanly.
  }
}

function isValidUnits(u: unknown): u is UnitPrefs {
  if (!u || typeof u !== 'object') return false;
  const obj = u as Record<string, unknown>;
  return (
    (obj.temp === 'C' || obj.temp === 'F') &&
    (obj.wind === 'km/h' || obj.wind === 'mph' || obj.wind === 'm/s') &&
    (obj.pressure === 'hPa' || obj.pressure === 'inHg')
  );
}

function isValidThemeMode(t: unknown): t is ThemeMode {
  return t === 'auto' || t === 'light' || t === 'dark';
}

export function validateImportedState(raw: unknown): BreezyWeatherState | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.cities) || obj.cities.length === 0) return null;

  const validCities = obj.cities.filter((c): c is CityWeather => {
    if (!c || typeof c !== 'object') return false;
    const rec = c as Record<string, unknown>;
    return (
      typeof rec.id === 'string' &&
      typeof rec.name === 'string' &&
      typeof rec.currentTempC === 'number' &&
      Array.isArray(rec.hourly) &&
      Array.isArray(rec.daily) &&
      typeof rec.astronomy === 'object' &&
      rec.astronomy !== null &&
      typeof rec.aqi === 'object' &&
      rec.aqi !== null &&
      typeof rec.pollen === 'object' &&
      rec.pollen !== null
    );
  });

  if (validCities.length === 0) return null;

  const activeCityId =
    typeof obj.activeCityId === 'string' && validCities.some((c) => c.id === obj.activeCityId)
      ? obj.activeCityId
      : validCities[0].id;

  const units: UnitPrefs = isValidUnits(obj.units) ? obj.units : { ...DEFAULT_UNITS };
  const themeMode: ThemeMode = isValidThemeMode(obj.themeMode) ? obj.themeMode : 'auto';
  const savedPlans: SavedTripPlan[] = Array.isArray(obj.savedPlans)
    ? (obj.savedPlans.filter(
        (p) =>
          p &&
          typeof p === 'object' &&
          typeof (p as Record<string, unknown>).id === 'string' &&
          typeof (p as Record<string, unknown>).planTitle === 'string',
      ) as SavedTripPlan[])
    : [];
  const manualPackingChecklist: PackingChecklistItem[] = Array.isArray(obj.manualPackingChecklist)
    ? (obj.manualPackingChecklist.filter(
        (item) =>
          item &&
          typeof item === 'object' &&
          typeof (item as Record<string, unknown>).id === 'string' &&
          typeof (item as Record<string, unknown>).text === 'string',
      ) as PackingChecklistItem[])
    : createStarterPackingChecklist();

  return {
    version: BREEZY_STATE_VERSION,
    activeCityId,
    units,
    themeMode,
    cities: validCities,
    savedPlans,
    manualPackingChecklist,
  };
}

export function exportStateAsJson(state: BreezyWeatherState): string {
  return JSON.stringify(state, null, 2);
}

export function importStateFromJson(rawJson: string): BreezyWeatherState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson) as unknown;
  } catch {
    throw new Error('Invalid JSON weather archive.');
  }
  const validated = validateImportedState(parsed);
  if (!validated) {
    throw new Error('JSON archive is missing valid Breezy Weather cities or forecast records.');
  }
  return validated;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportWeatherLogAsCsv(city: CityWeather, units: UnitPrefs): string {
  const header = [
    'record_type',
    'city',
    'label',
    `temp_${units.temp}`,
    `min_temp_${units.temp}`,
    `max_temp_${units.temp}`,
    'precip_prob_pct',
    'precip_mm',
    `wind_${units.wind}`,
    'humidity_pct',
    'uv_index',
    'condition',
  ].join(',');

  const rows: string[] = [header];

  for (const h of city.hourly) {
    rows.push(
      [
        'hourly',
        city.name,
        h.hourLabel,
        convertTemp(h.tempC, units.temp).toFixed(1),
        '',
        '',
        h.precipProb,
        h.precipMm.toFixed(1),
        convertWind(h.windKmh, units.wind).toFixed(1),
        h.humidity,
        h.uvIndex.toFixed(1),
        h.condition,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  for (const d of city.daily) {
    rows.push(
      [
        'daily',
        city.name,
        `${d.dayLabel} (${d.dateIso})`,
        '',
        convertTemp(d.minTempC, units.temp).toFixed(1),
        convertTemp(d.maxTempC, units.temp).toFixed(1),
        d.precipProb,
        d.precipMm.toFixed(1),
        convertWind(d.windMaxKmh, units.wind).toFixed(1),
        d.humidity,
        d.uvMax.toFixed(1),
        d.conditionLabel,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return rows.join('\n');
}

export interface ParsedCsvWeatherLog {
  readonly cityName: string;
  readonly hourlyCount: number;
  readonly dailyCount: number;
  readonly avgTempC: number;
  readonly maxPrecipProb: number;
  readonly importedAlert: WeatherAlert;
}

function splitCsvRow(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function importWeatherLogFromCsv(csvText: string): ParsedCsvWeatherLog {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    throw new Error('CSV weather log must contain a header row and at least one data row.');
  }

  const headers = splitCsvRow(lines[0]).map((h) => h.toLowerCase());
  const typeIdx = headers.indexOf('record_type');
  const cityIdx = headers.indexOf('city');
  const tempIdx = headers.findIndex((h) => h.startsWith('temp_'));
  const precipIdx = headers.indexOf('precip_prob_pct');

  if (typeIdx === -1 || cityIdx === -1) {
    throw new Error('CSV weather log is missing required record_type and city columns.');
  }

  const isFahrenheit = tempIdx !== -1 && headers[tempIdx].endsWith('_f');
  let cityName = '';
  let hourlyCount = 0;
  let dailyCount = 0;
  let tempSumC = 0;
  let tempSamples = 0;
  let maxPrecipProb = 0;

  for (let i = 1; i < lines.length; i += 1) {
    const row = splitCsvRow(lines[i]);
    const recType = (row[typeIdx] ?? '').toLowerCase();
    if (!cityName && row[cityIdx]) cityName = row[cityIdx];

    if (recType === 'hourly') {
      hourlyCount += 1;
      if (tempIdx !== -1 && row[tempIdx]) {
        const rawT = Number.parseFloat(row[tempIdx]);
        if (Number.isFinite(rawT)) {
          tempSumC += isFahrenheit ? fahrenheitToCelsius(rawT) : rawT;
          tempSamples += 1;
        }
      }
    } else if (recType === 'daily') {
      dailyCount += 1;
    }

    if (precipIdx !== -1 && row[precipIdx]) {
      const p = Number.parseFloat(row[precipIdx]);
      if (Number.isFinite(p)) maxPrecipProb = Math.max(maxPrecipProb, Math.round(p));
    }
  }

  if (hourlyCount === 0 && dailyCount === 0) {
    throw new Error('CSV weather log contained no valid hourly or daily rows.');
  }

  const avgTempC = tempSamples > 0 ? Number((tempSumC / tempSamples).toFixed(1)) : 18;
  const resolvedCity = cityName || 'Imported Station';

  return {
    cityName: resolvedCity,
    hourlyCount,
    dailyCount,
    avgTempC,
    maxPrecipProb,
    importedAlert: {
      id: `alert-csv-${Date.now()}`,
      severity: 'advisory',
      title: `Imported CSV Weather Log (${resolvedCity})`,
      headline: `Loaded ${hourlyCount} hourly and ${dailyCount} daily records (avg ${avgTempC}°C, peak rain chance ${maxPrecipProb}%).`,
      effectiveWindow: 'Imported local archive',
      source: 'Breezy Weather CSV Log',
      acknowledged: false,
    },
  };
}
