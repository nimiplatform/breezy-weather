import type {
  AirQuality,
  Astronomy,
  BreezyWeatherState,
  CityWeather,
  DailyForecast,
  GeocodingLocationResult,
  HourlyPoint,
  LiveWeatherObservation,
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

export const BREEZY_STORAGE_KEY = 'breezy-weather.open-meteo.v2';
export const BREEZY_STATE_VERSION = 2;

export const OPEN_METEO_FORECAST_ORIGIN = 'https://api.open-meteo.com';
export const OPEN_METEO_AIR_QUALITY_ORIGIN = 'https://air-quality-api.open-meteo.com';
export const OPEN_METEO_GEOCODING_ORIGIN = 'https://geocoding-api.open-meteo.com';

export const DEFAULT_UNITS: UnitPrefs = {
  temp: 'C',
  wind: 'km/h',
  pressure: 'hPa',
};

export interface OpenMeteoEndpoints {
  readonly forecastOrigin?: string;
  readonly airQualityOrigin?: string;
  readonly geocodingOrigin?: string;
}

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

/** Magnus-Tetens approximation for real dew point from live temperature (°C) and RH (%). */
export function computeDewPointC(tempC: number, relativeHumidity: number): number {
  const rh = Math.max(1, Math.min(100, relativeHumidity));
  const a = 17.625;
  const b = 243.04;
  const gamma = Math.log(rh / 100) + (a * tempC) / (b + tempC);
  return Number(((b * gamma) / (a - gamma)).toFixed(1));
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
      guidance: 'Clean air — suitable for prolonged outdoor activity and natural ventilation.',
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

function pollenGrainsToTier(grainsPerM3: number): number {
  if (grainsPerM3 <= 0) return 0;
  if (grainsPerM3 < 15) return 1;
  if (grainsPerM3 < 50) return 2;
  if (grainsPerM3 < 150) return 3;
  return 4;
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

export function formatMinutesAsClock(totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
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

/** Astronomical synodic lunar phase fraction (0 = New Moon, 0.5 = Full Moon). */
export function computeMoonPhaseFraction(date: Date): number {
  const knownNewMoonMs = Date.UTC(2000, 0, 6, 18, 14, 0);
  const synodicMonthMs = 29.53058867 * 24 * 60 * 60 * 1000;
  const elapsed = date.getTime() - knownNewMoonMs;
  const phase = ((elapsed % synodicMonthMs) + synodicMonthMs) % synodicMonthMs;
  return Number((phase / synodicMonthMs).toFixed(4));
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
// Saved Coordinate Directory (ZERO synthetic weather; all start pending fetch)
// ============================================================================

export function createSavedLocation(input: {
  readonly id?: string;
  readonly name: string;
  readonly region?: string;
  readonly country?: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly timezone?: string;
}): CityWeather {
  const cleanName = input.name.trim() || 'Saved Location';
  const slug = cleanName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return {
    id: input.id ?? `city-${slug || 'loc'}-${Math.round(Math.abs(input.latitude * 100))}-${Math.round(Math.abs(input.longitude * 100))}`,
    name: cleanName,
    region: input.region?.trim() || '',
    country: input.country?.trim() || '',
    latitude: Number(input.latitude.toFixed(4)),
    longitude: Number(input.longitude.toFixed(4)),
    timezone: input.timezone?.trim() || 'auto',
    syncStatus: 'pending',
    lastError: null,
    observation: null,
  };
}

export function createStarterCities(): CityWeather[] {
  return [
    createSavedLocation({
      id: 'city-kyoto',
      name: 'Kyoto',
      region: 'Kyoto Prefecture',
      country: 'Japan',
      latitude: 35.0116,
      longitude: 135.7681,
      timezone: 'Asia/Tokyo',
    }),
    createSavedLocation({
      id: 'city-san-francisco',
      name: 'San Francisco',
      region: 'California',
      country: 'United States',
      latitude: 37.7749,
      longitude: -122.4194,
      timezone: 'America/Los_Angeles',
    }),
    createSavedLocation({
      id: 'city-london',
      name: 'London',
      region: 'Greater London',
      country: 'United Kingdom',
      latitude: 51.5072,
      longitude: -0.1276,
      timezone: 'Europe/London',
    }),
    createSavedLocation({
      id: 'city-reykjavik',
      name: 'Reykjavik',
      region: 'Capital Region',
      country: 'Iceland',
      latitude: 64.1466,
      longitude: -21.9426,
      timezone: 'Atlantic/Reykjavik',
    }),
  ];
}

export function createStarterPackingChecklist(): PackingChecklistItem[] {
  return [
    { id: 'pack-1', text: 'Packable waterproof rain shell', checked: false, category: 'layers' },
    { id: 'pack-2', text: 'SPF 50+ sunscreen & UV sunglasses', checked: false, category: 'safety' },
    { id: 'pack-3', text: 'Refillable insulated water bottle', checked: false, category: 'gear' },
  ];
}

export function createStarterState(): BreezyWeatherState {
  const cities = createStarterCities();
  return {
    version: BREEZY_STATE_VERSION,
    activeCityId: cities[0].id,
    units: { ...DEFAULT_UNITS },
    themeMode: 'auto',
    cities,
    savedPlans: [],
    manualPackingChecklist: createStarterPackingChecklist(),
  };
}

// ============================================================================
// WMO Weather Interpretation & Live Open-Meteo Telemetry Clients
// ============================================================================

export function mapWmoCodeToCondition(
  wmoCode: number,
  isDay: boolean,
): { readonly condition: WeatherCondition; readonly label: string } {
  if (wmoCode === 0) {
    return { condition: isDay ? 'clear-day' : 'clear-night', label: isDay ? 'Clear Sky' : 'Clear Night' };
  }
  if (wmoCode === 1 || wmoCode === 2) {
    return {
      condition: isDay ? 'partly-cloudy' : 'clear-night',
      label: wmoCode === 1 ? 'Mainly Clear' : 'Partly Cloudy',
    };
  }
  if (wmoCode === 3) {
    return { condition: 'cloudy', label: 'Overcast' };
  }
  if (wmoCode === 45 || wmoCode === 48) {
    return { condition: 'fog', label: wmoCode === 48 ? 'Rime Fog' : 'Fog' };
  }
  if (wmoCode >= 51 && wmoCode <= 57) {
    return { condition: 'rain', label: wmoCode >= 56 ? 'Freezing Drizzle' : 'Drizzle' };
  }
  if ((wmoCode >= 61 && wmoCode <= 67) || (wmoCode >= 80 && wmoCode <= 82)) {
    return {
      condition: 'rain',
      label: wmoCode >= 65 || wmoCode === 82 ? 'Heavy Rain' : wmoCode >= 63 || wmoCode === 81 ? 'Moderate Rain' : 'Light Rain',
    };
  }
  if ((wmoCode >= 71 && wmoCode <= 77) || wmoCode === 85 || wmoCode === 86) {
    return { condition: 'snow', label: 'Snow Showers' };
  }
  if (wmoCode >= 95) {
    return { condition: 'thunder', label: wmoCode >= 96 ? 'Thunderstorm with Hail' : 'Thunderstorm' };
  }
  return { condition: isDay ? 'partly-cloudy' : 'clear-night', label: 'Variable' };
}

function deriveThresholdAdvisories(input: {
  readonly cityName: string;
  readonly weatherCode: number;
  readonly windGustKmh: number;
  readonly uvIndex: number;
  readonly aqi: AirQuality | null;
  readonly next24hMaxPrecipProb: number;
  readonly observedAtLabel: string;
}): WeatherAlert[] {
  const alerts: WeatherAlert[] = [];
  if (input.weatherCode >= 95) {
    alerts.push({
      id: `threshold-thunder-${input.weatherCode}`,
      severity: 'warning',
      title: 'Thunderstorm Observed',
      headline: `Open-Meteo WMO code ${input.weatherCode} indicates thunderstorm activity near ${input.cityName}. Seek shelter and check local meteorological warnings.`,
      effectiveWindow: `Observed ${input.observedAtLabel}`,
      source: 'Threshold advisory from live Open-Meteo telemetry',
      acknowledged: false,
    });
  }
  if (input.windGustKmh >= 55) {
    alerts.push({
      id: 'threshold-wind',
      severity: 'watch',
      title: 'Strong Wind Gusts',
      headline: `Live gusts reached ${Math.round(input.windGustKmh)} km/h in ${input.cityName}. Secure loose gear outdoors.`,
      effectiveWindow: `Observed ${input.observedAtLabel}`,
      source: 'Threshold advisory from live Open-Meteo telemetry',
      acknowledged: false,
    });
  }
  if (input.uvIndex >= 8) {
    alerts.push({
      id: 'threshold-uv',
      severity: 'advisory',
      title: 'Very High UV Exposure',
      headline: `Live UV index is ${input.uvIndex.toFixed(1)}. Use SPF 50+ protection and limit midday direct sun.`,
      effectiveWindow: `Observed ${input.observedAtLabel}`,
      source: 'Threshold advisory from live Open-Meteo telemetry',
      acknowledged: false,
    });
  }
  if (input.aqi && input.aqi.aqi >= 151) {
    alerts.push({
      id: 'threshold-aqi',
      severity: 'watch',
      title: 'Elevated Air Quality Index',
      headline: `Live US EPA AQI is ${input.aqi.aqi} (PM2.5 ${input.aqi.pm25} µg/m³). Consider limiting prolonged outdoor exertion.`,
      effectiveWindow: `Observed ${input.observedAtLabel}`,
      source: 'Threshold advisory from live Open-Meteo Air Quality telemetry',
      acknowledged: false,
    });
  }
  if (input.next24hMaxPrecipProb >= 80 && input.weatherCode < 95) {
    alerts.push({
      id: 'threshold-rain',
      severity: 'advisory',
      title: 'High Precipitation Chance (Next 24h)',
      headline: `Hourly precipitation probability peaks at ${input.next24hMaxPrecipProb}% over the next 24 hours in ${input.cityName}.`,
      effectiveWindow: 'Next 24 hours',
      source: 'Threshold advisory from live Open-Meteo telemetry',
      acknowledged: false,
    });
  }
  return alerts;
}

export async function searchOpenMeteoLocations(
  query: string,
  options: {
    readonly fetchImpl?: typeof fetch;
    readonly signal?: AbortSignal;
    readonly endpoints?: OpenMeteoEndpoints;
  } = {},
): Promise<GeocodingLocationResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const origin = (options.endpoints?.geocodingOrigin ?? OPEN_METEO_GEOCODING_ORIGIN).replace(/\/+$/u, '');
  const url = `${origin}/v1/search?name=${encodeURIComponent(trimmed)}&count=8&language=en&format=json`;

  const response = await fetchImpl(url, { signal: options.signal });
  if (!response.ok) {
    throw new Error(`Open-Meteo Geocoding returned HTTP ${response.status}`);
  }
  const payload = (await response.json()) as {
    results?: Array<{
      id?: number;
      name?: string;
      admin1?: string;
      country?: string;
      latitude?: number;
      longitude?: number;
      timezone?: string;
    }>;
  };
  if (!Array.isArray(payload.results)) return [];
  return payload.results
    .filter(
      (item): item is Required<Pick<typeof item, 'name' | 'latitude' | 'longitude'>> & typeof item =>
        typeof item.name === 'string' &&
        typeof item.latitude === 'number' &&
        typeof item.longitude === 'number',
    )
    .map((item, idx) => ({
      id: typeof item.id === 'number' ? item.id : idx + 1,
      name: item.name,
      region: typeof item.admin1 === 'string' ? item.admin1 : '',
      country: typeof item.country === 'string' ? item.country : '',
      latitude: Number(item.latitude.toFixed(4)),
      longitude: Number(item.longitude.toFixed(4)),
      timezone: typeof item.timezone === 'string' ? item.timezone : 'auto',
    }));
}

export async function fetchOpenMeteoCityUpdate(
  city: CityWeather,
  fetchImpl: typeof fetch = globalThis.fetch,
  options: {
    readonly signal?: AbortSignal;
    readonly endpoints?: OpenMeteoEndpoints;
    readonly now?: () => Date;
  } = {},
): Promise<CityWeather> {
  const forecastOrigin = (options.endpoints?.forecastOrigin ?? OPEN_METEO_FORECAST_ORIGIN).replace(/\/+$/u, '');
  const aqiOrigin = (options.endpoints?.airQualityOrigin ?? OPEN_METEO_AIR_QUALITY_ORIGIN).replace(/\/+$/u, '');

  const forecastUrl =
    `${forecastOrigin}/v1/forecast?latitude=${encodeURIComponent(String(city.latitude))}&longitude=${encodeURIComponent(String(city.longitude))}` +
    '&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m' +
    '&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_direction_10m,relative_humidity_2m,uv_index,visibility' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max' +
    '&forecast_days=7&timezone=auto';

  const aqiUrl =
    `${aqiOrigin}/v1/air-quality?latitude=${encodeURIComponent(String(city.latitude))}&longitude=${encodeURIComponent(String(city.longitude))}` +
    '&current=us_aqi,pm2_5,pm10,ozone,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide,alder_pollen,birch_pollen,grass_pollen,mugwort_pollen,olive_pollen,ragweed_pollen&timezone=auto';

  const [forecastRes, aqiRes] = await Promise.all([
    fetchImpl(forecastUrl, { signal: options.signal }),
    fetchImpl(aqiUrl, { signal: options.signal }).catch(() => null),
  ]);

  if (!forecastRes.ok) {
    throw new Error(`Open-Meteo Forecast returned HTTP ${forecastRes.status}`);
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
      visibility?: number[];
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

  if (!fData.current || typeof fData.current.temperature_2m !== 'number') {
    throw new Error('Open-Meteo Forecast payload is missing current temperature_2m.');
  }

  let nextAqi: AirQuality | null = null;
  let nextPollen: PollenProfile = {
    available: false,
    tree: 0,
    grass: 0,
    weed: 0,
    dominantSource: 'Unavailable for region',
    advisory: 'Open-Meteo pollen observations are primarily published for European coverage zones.',
  };

  if (aqiRes && aqiRes.ok) {
    const aData = (await aqiRes.json()) as {
      current?: {
        us_aqi?: number | null;
        pm2_5?: number | null;
        pm10?: number | null;
        ozone?: number | null;
        nitrogen_dioxide?: number | null;
        sulphur_dioxide?: number | null;
        carbon_monoxide?: number | null;
        alder_pollen?: number | null;
        birch_pollen?: number | null;
        grass_pollen?: number | null;
        mugwort_pollen?: number | null;
        olive_pollen?: number | null;
        ragweed_pollen?: number | null;
      };
    };
    if (aData.current && typeof aData.current.us_aqi === 'number') {
      nextAqi = {
        aqi: Math.round(aData.current.us_aqi),
        pm25: Number((aData.current.pm2_5 ?? 0).toFixed(1)),
        pm10: Number((aData.current.pm10 ?? 0).toFixed(1)),
        o3: Math.round(aData.current.ozone ?? 0),
        no2: Math.round(aData.current.nitrogen_dioxide ?? 0),
        so2: Math.round(aData.current.sulphur_dioxide ?? 0),
        co: Math.round(aData.current.carbon_monoxide ?? 0),
      };
    }

    const c = aData.current;
    const rawTree = [c?.alder_pollen, c?.birch_pollen, c?.olive_pollen].filter(
      (v): v is number => typeof v === 'number' && Number.isFinite(v),
    );
    const rawGrass = typeof c?.grass_pollen === 'number' && Number.isFinite(c.grass_pollen) ? c.grass_pollen : null;
    const rawWeed = [c?.mugwort_pollen, c?.ragweed_pollen].filter(
      (v): v is number => typeof v === 'number' && Number.isFinite(v),
    );

    if (rawTree.length > 0 || rawGrass !== null || rawWeed.length > 0) {
      const treeMax = rawTree.length > 0 ? Math.max(...rawTree) : 0;
      const grassVal = rawGrass ?? 0;
      const weedMax = rawWeed.length > 0 ? Math.max(...rawWeed) : 0;
      const treeTier = pollenGrainsToTier(treeMax);
      const grassTier = pollenGrainsToTier(grassVal);
      const weedTier = pollenGrainsToTier(weedMax);
      const dominant =
        treeTier >= grassTier && treeTier >= weedTier && treeTier > 0
          ? 'Tree pollen'
          : grassTier >= weedTier && grassTier > 0
            ? 'Grass pollen'
            : weedTier > 0
              ? 'Weed pollen'
              : 'Low airborne pollen';
      nextPollen = {
        available: true,
        tree: treeTier,
        grass: grassTier,
        weed: weedTier,
        dominantSource: dominant,
        advisory: `Live Open-Meteo pollen grains/m³: Tree ${treeMax.toFixed(1)}, Grass ${grassVal.toFixed(1)}, Weed ${weedMax.toFixed(1)}.`,
      };
    }
  }

  const cur = fData.current;
  const rawTemp = cur.temperature_2m;
  if (typeof rawTemp !== 'number') {
    throw new Error('Open-Meteo Forecast payload is missing current temperature_2m.');
  }
  const isDay = (cur.is_day ?? 1) === 1;
  const weatherCode = cur.weather_code ?? 0;
  const mapped = mapWmoCodeToCondition(weatherCode, isDay);
  const currentTimeStr = cur.time?.slice(11, 16) || '12:00';
  const currentTempC = Number(rawTemp.toFixed(1));
  const feelsLikeC = Number((cur.apparent_temperature ?? currentTempC).toFixed(1));
  const humidity = Math.round(cur.relative_humidity_2m ?? 50);
  const pressureHpa = Math.round(cur.surface_pressure ?? 1013);
  const cloudCover = Math.round(cur.cloud_cover ?? 0);
  const windKmh = Math.round(cur.wind_speed_10m ?? 0);
  const windGustKmh = Math.round(cur.wind_gusts_10m ?? windKmh);
  const windDeg = Math.round(cur.wind_direction_10m ?? 0);
  const dewPointC = computeDewPointC(currentTempC, humidity);

  const hTimes = fData.hourly?.time ?? [];
  const startIdx = Math.max(
    0,
    hTimes.findIndex((t) => (cur.time ? t >= cur.time.slice(0, 13) : true)),
  );
  const hourlyCount = Math.min(24, Math.max(0, hTimes.length - startIdx));
  const nextHourly: HourlyPoint[] = Array.from({ length: hourlyCount }, (_, offset) => {
    const i = startIdx + offset;
    const hh = Number.parseInt(hTimes[i]?.slice(11, 13) ?? '0', 10) || 0;
    const hMapped = mapWmoCodeToCondition(
      fData.hourly?.weather_code?.[i] ?? weatherCode,
      hh >= 6 && hh < 19,
    );
    return {
      hour24: hh,
      hourLabel: offset === 0 ? 'Now' : `${String(hh).padStart(2, '0')}:00`,
      tempC: Number((fData.hourly?.temperature_2m?.[i] ?? currentTempC).toFixed(1)),
      feelsLikeC: Number((fData.hourly?.apparent_temperature?.[i] ?? feelsLikeC).toFixed(1)),
      precipProb: Math.round(fData.hourly?.precipitation_probability?.[i] ?? 0),
      precipMm: Number((fData.hourly?.precipitation?.[i] ?? 0).toFixed(1)),
      windKmh: Math.round(fData.hourly?.wind_speed_10m?.[i] ?? windKmh),
      windDeg: Math.round(fData.hourly?.wind_direction_10m?.[i] ?? windDeg),
      humidity: Math.round(fData.hourly?.relative_humidity_2m?.[i] ?? humidity),
      uvIndex: Number((fData.hourly?.uv_index?.[i] ?? 0).toFixed(1)),
      condition: hMapped.condition,
    };
  });

  const rawVisibilityM = fData.hourly?.visibility?.[startIdx];
  const visibilityKm =
    typeof rawVisibilityM === 'number' && Number.isFinite(rawVisibilityM)
      ? Number((rawVisibilityM / 1000).toFixed(1))
      : null;

  const dTimes = fData.daily?.time ?? [];
  const nextDaily: DailyForecast[] = dTimes.slice(0, 7).map((dateIso, i) => {
    const dMapped = mapWmoCodeToCondition(fData.daily?.weather_code?.[i] ?? 0, true);
    const weekday =
      i === 0
        ? 'Today'
        : new Date(`${dateIso}T12:00:00Z`).toLocaleDateString('en-US', {
            weekday: 'short',
            timeZone: 'UTC',
          });
    const minC = Math.round(fData.daily?.temperature_2m_min?.[i] ?? currentTempC);
    const maxC = Math.round(fData.daily?.temperature_2m_max?.[i] ?? currentTempC);
    return {
      dayLabel: weekday,
      dateIso,
      condition: dMapped.condition,
      conditionLabel: dMapped.label,
      minTempC: minC,
      maxTempC: maxC,
      precipProb: Math.round(fData.daily?.precipitation_probability_max?.[i] ?? 0),
      precipMm: Number((fData.daily?.precipitation_sum?.[i] ?? 0).toFixed(1)),
      uvMax: Number((fData.daily?.uv_index_max?.[i] ?? 0).toFixed(1)),
      windMaxKmh: Math.round(fData.daily?.wind_speed_10m_max?.[i] ?? windKmh),
      humidity,
      summary: `${dMapped.label} (${minC}°C – ${maxC}°C) via live Open-Meteo.`,
    };
  });

  const sunriseIso = fData.daily?.sunrise?.[0];
  const sunsetIso = fData.daily?.sunset?.[0];
  const sunriseTime = sunriseIso ? sunriseIso.slice(11, 16) : '06:00';
  const sunsetTime = sunsetIso ? sunsetIso.slice(11, 16) : '18:00';
  const riseMin = parseTimeToMinutes(sunriseTime);
  const setMin = parseTimeToMinutes(sunsetTime);
  const nowDate = options.now ? options.now() : new Date();
  const lastSyncedIso = nowDate.toISOString();
  const moonFraction = computeMoonPhaseFraction(nowDate);
  const moon = describeMoonPhase(moonFraction);
  const uvIndex = nextHourly[0]?.uvIndex ?? 0;
  const next24hMaxPrecipProb = nextHourly.reduce((m, h) => Math.max(m, h.precipProb), 0);

  const alerts = deriveThresholdAdvisories({
    cityName: city.name,
    weatherCode,
    windGustKmh,
    uvIndex,
    aqi: nextAqi,
    next24hMaxPrecipProb,
    observedAtLabel: cur.time || lastSyncedIso,
  });

  const observation: LiveWeatherObservation = {
    timezone: fData.timezone || city.timezone,
    localTimeLabel: cur.time ? cur.time.replace('T', ' ') : currentTimeStr,
    isNight: !isDay,
    condition: mapped.condition,
    conditionLabel: mapped.label,
    currentTempC,
    feelsLikeC,
    dewPointC,
    humidity,
    pressureHpa,
    visibilityKm,
    cloudCover,
    windKmh,
    windGustKmh,
    windDeg,
    uvIndex,
    aqi: nextAqi,
    pollen: nextPollen,
    astronomy: {
      sunriseTime,
      sunsetTime,
      currentTime: currentTimeStr,
      goldenHourMorning: `${sunriseTime}–${formatMinutesAsClock(riseMin + 55)}`,
      goldenHourEvening: `${formatMinutesAsClock(setMin - 55)}–${sunsetTime}`,
      moonPhaseFraction: moonFraction,
      moonIllumination: moon.illumination,
      moonPhaseName: moon.name,
    },
    hourly: nextHourly,
    daily: nextDaily,
    alerts,
    dataSource: 'open-meteo',
    lastSyncedIso,
  };

  return {
    ...city,
    timezone: observation.timezone,
    syncStatus: 'live',
    lastError: null,
    observation,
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

function isValidLiveObservation(obs: unknown): obs is LiveWeatherObservation {
  if (!obs || typeof obs !== 'object' || Array.isArray(obs)) return false;
  const rec = obs as Record<string, unknown>;
  return (
    rec.dataSource === 'open-meteo' &&
    typeof rec.lastSyncedIso === 'string' &&
    rec.lastSyncedIso.length >= 10 &&
    typeof rec.currentTempC === 'number' &&
    Array.isArray(rec.hourly) &&
    Array.isArray(rec.daily) &&
    typeof rec.astronomy === 'object' &&
    rec.astronomy !== null &&
    typeof rec.pollen === 'object' &&
    rec.pollen !== null
  );
}

export function validateImportedState(raw: unknown): BreezyWeatherState | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.cities) || obj.cities.length === 0) return null;

  const validCities: CityWeather[] = [];
  for (const item of obj.cities) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    if (
      typeof rec.id !== 'string' ||
      typeof rec.name !== 'string' ||
      typeof rec.latitude !== 'number' ||
      typeof rec.longitude !== 'number'
    ) {
      continue;
    }
    const observation = isValidLiveObservation(rec.observation) ? rec.observation : null;
    validCities.push({
      id: rec.id,
      name: rec.name,
      region: typeof rec.region === 'string' ? rec.region : '',
      country: typeof rec.country === 'string' ? rec.country : '',
      latitude: rec.latitude,
      longitude: rec.longitude,
      timezone: typeof rec.timezone === 'string' ? rec.timezone : 'auto',
      syncStatus: observation ? 'live' : 'pending',
      lastError: null,
      observation,
    });
  }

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
    throw new Error('JSON archive is missing valid saved locations or Open-Meteo records.');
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
  if (!city.observation) {
    throw new Error(`No live Open-Meteo observation is cached for ${city.name} yet.`);
  }
  const obs = city.observation;
  const header = [
    'record_type',
    'city',
    'source',
    'synced_at_utc',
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

  for (const h of obs.hourly) {
    rows.push(
      [
        'hourly',
        city.name,
        obs.dataSource,
        obs.lastSyncedIso,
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

  for (const d of obs.daily) {
    rows.push(
      [
        'daily',
        city.name,
        obs.dataSource,
        obs.lastSyncedIso,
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
  readonly summaryText: string;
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

  const avgTempC = tempSamples > 0 ? Number((tempSumC / tempSamples).toFixed(1)) : 0;
  const resolvedCity = cityName || 'Imported Station';

  return {
    cityName: resolvedCity,
    hourlyCount,
    dailyCount,
    avgTempC,
    maxPrecipProb,
    summaryText: `Parsed CSV weather log for ${resolvedCity}: ${hourlyCount} hourly & ${dailyCount} daily entries (avg ${avgTempC}°C, peak rain chance ${maxPrecipProb}%).`,
  };
}
