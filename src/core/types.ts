export type WeatherCondition =
  | 'clear-day'
  | 'clear-night'
  | 'partly-cloudy'
  | 'cloudy'
  | 'rain'
  | 'snow'
  | 'fog'
  | 'thunder';

export type TempUnit = 'C' | 'F';
export type WindUnit = 'km/h' | 'mph' | 'm/s';
export type PressureUnit = 'hPa' | 'inHg';
export type ThemeMode = 'auto' | 'light' | 'dark';

export interface UnitPrefs {
  readonly temp: TempUnit;
  readonly wind: WindUnit;
  readonly pressure: PressureUnit;
}

export interface HourlyPoint {
  readonly hour24: number;
  readonly hourLabel: string;
  readonly tempC: number;
  readonly feelsLikeC: number;
  readonly precipProb: number;
  readonly precipMm: number;
  readonly windKmh: number;
  readonly windDeg: number;
  readonly humidity: number;
  readonly uvIndex: number;
  readonly condition: WeatherCondition;
}

export interface DailyForecast {
  readonly dayLabel: string;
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
}

export interface AirQuality {
  readonly aqi: number;
  readonly pm25: number;
  readonly pm10: number;
  readonly o3: number;
  readonly no2: number;
  readonly so2: number;
  readonly co: number;
}

export interface PollenProfile {
  readonly available: boolean;
  readonly tree: number;
  readonly grass: number;
  readonly weed: number;
  readonly dominantSource: string;
  readonly advisory: string;
}

export interface Astronomy {
  readonly sunriseTime: string;
  readonly sunsetTime: string;
  readonly currentTime: string;
  readonly goldenHourMorning: string;
  readonly goldenHourEvening: string;
  readonly moonPhaseFraction: number;
  readonly moonIllumination: number;
  readonly moonPhaseName: string;
}

export interface WeatherAlert {
  readonly id: string;
  readonly severity: 'advisory' | 'watch' | 'warning';
  readonly title: string;
  readonly headline: string;
  readonly effectiveWindow: string;
  readonly source: string;
  readonly acknowledged: boolean;
}

export interface PackingChecklistItem {
  readonly id: string;
  readonly text: string;
  readonly checked: boolean;
  readonly category: 'layers' | 'gear' | 'safety';
}

export interface SavedTripPlan {
  readonly id: string;
  readonly cityId: string;
  readonly cityName: string;
  readonly planTitle: string;
  readonly bestWindow: string;
  readonly weatherSummary: string;
  readonly clothingLayers: readonly string[];
  readonly gearChecklist: readonly PackingChecklistItem[];
  readonly cautions: readonly string[];
  readonly createdAtIso: string;
  readonly source: 'ai' | 'manual';
}

export interface LiveWeatherObservation {
  readonly timezone: string;
  readonly localTimeLabel: string;
  readonly isNight: boolean;
  readonly condition: WeatherCondition;
  readonly conditionLabel: string;
  readonly currentTempC: number;
  readonly feelsLikeC: number;
  readonly dewPointC: number;
  readonly humidity: number;
  readonly pressureHpa: number;
  readonly visibilityKm: number | null;
  readonly cloudCover: number;
  readonly windKmh: number;
  readonly windGustKmh: number;
  readonly windDeg: number;
  readonly uvIndex: number;
  readonly aqi: AirQuality | null;
  readonly pollen: PollenProfile;
  readonly astronomy: Astronomy;
  readonly hourly: readonly HourlyPoint[];
  readonly daily: readonly DailyForecast[];
  readonly alerts: readonly WeatherAlert[];
  readonly dataSource: 'open-meteo';
  readonly lastSyncedIso: string;
}

export type CitySyncStatus = 'pending' | 'live' | 'error';

export interface CityWeather {
  readonly id: string;
  readonly name: string;
  readonly region: string;
  readonly country: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly timezone: string;
  readonly syncStatus: CitySyncStatus;
  readonly lastError: string | null;
  readonly observation: LiveWeatherObservation | null;
}

export interface GeocodingLocationResult {
  readonly id: number;
  readonly name: string;
  readonly region: string;
  readonly country: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly timezone: string;
}

export interface BreezyWeatherState {
  readonly version: number;
  readonly activeCityId: string;
  readonly units: UnitPrefs;
  readonly themeMode: ThemeMode;
  readonly cities: readonly CityWeather[];
  readonly savedPlans: readonly SavedTripPlan[];
  readonly manualPackingChecklist: readonly PackingChecklistItem[];
}
