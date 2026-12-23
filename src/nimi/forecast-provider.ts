import {
  getNimiShell,
  waitForNimiShell,
  type NimiAppScope,
  type NimiShellElement,
} from '@nimiplatform/app-shell';
import type {
  NimiAppIntegrationProvider,
  NimiIntegrationProviderOperation,
} from '@nimiplatform/sdk/app';
import {
  convertTemp,
  degreesToCompass,
  getAqiTier,
  getUvTier,
  loadBreezyState,
} from '@/core/weather';
import type { BreezyWeatherState, CityWeather, TempUnit } from '@/core/types';

export const BREEZY_FORECAST_INTEGRATION_ID =
  'io.github.nimiplatform.breezy_weather.forecast.v1';
export const BREEZY_FORECAST_DISPLAY_NAME =
  'Breezy Weather (Open-Meteo) · Live Forecasts & Saved Locations';
export const BREEZY_FORECAST_GET_CURRENT_OP = 'forecast.get_current';
export const BREEZY_FORECAST_LIST_LOCATIONS_OP = 'forecast.list_locations';

export interface ForecastGetCurrentInput {
  readonly cityId?: string;
  readonly query?: string;
  readonly unit?: TempUnit;
}

export interface ForecastGetCurrentOutput {
  readonly cityId: string;
  readonly name: string;
  readonly region: string;
  readonly country: string;
  readonly timezone: string;
  readonly localTimeLabel: string;
  readonly condition: string;
  readonly conditionLabel: string;
  readonly unit: TempUnit;
  readonly tempC: number;
  readonly displayTemp: number;
  readonly feelsLikeC: number;
  readonly humidity: number;
  readonly windKmh: number;
  readonly windDirection: string;
  readonly pressureHpa: number;
  readonly uvIndex: number;
  readonly uvLevel: string;
  readonly aqi: number | null;
  readonly aqiLevel: string | null;
  readonly sunriseTime: string;
  readonly sunsetTime: string;
  readonly goldenHourEvening: string;
  readonly next6hMaxPrecipProb: number;
  readonly activeAlertCount: number;
  readonly savedPlanCount: number;
  readonly dataSource: 'open-meteo';
  readonly lastSyncedIso: string;
}

export interface ForecastListLocationsInput {
  readonly query?: string;
  readonly limit?: number;
}

export interface ExportedLocationSummary {
  readonly cityId: string;
  readonly name: string;
  readonly region: string;
  readonly country: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly condition: string;
  readonly conditionLabel: string;
  readonly tempC: number;
  readonly aqi: number | null;
  readonly uvIndex: number;
  readonly activeAlertCount: number;
  readonly savedPlanCount: number;
  readonly isActive: boolean;
  readonly dataSource: 'open-meteo';
  readonly lastSyncedIso: string;
}

export interface ForecastListLocationsOutput {
  readonly totalLocations: number;
  readonly liveSyncedLocations: number;
  readonly activeCityId: string;
  readonly locations: readonly ExportedLocationSummary[];
}

const FORECAST_GET_CURRENT_INPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    cityId: { type: 'string', maxLength: 96 },
    query: { type: 'string', maxLength: 120 },
    unit: { type: 'string', enum: ['C', 'F'] },
  },
});

const FORECAST_GET_CURRENT_OUTPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    cityId: { type: 'string' },
    name: { type: 'string' },
    region: { type: 'string' },
    country: { type: 'string' },
    timezone: { type: 'string' },
    localTimeLabel: { type: 'string' },
    condition: { type: 'string' },
    conditionLabel: { type: 'string' },
    unit: { type: 'string' },
    tempC: { type: 'number' },
    displayTemp: { type: 'number' },
    feelsLikeC: { type: 'number' },
    humidity: { type: 'integer' },
    windKmh: { type: 'number' },
    windDirection: { type: 'string' },
    pressureHpa: { type: 'integer' },
    uvIndex: { type: 'number' },
    uvLevel: { type: 'string' },
    aqi: { type: ['integer', 'null'] },
    aqiLevel: { type: ['string', 'null'] },
    sunriseTime: { type: 'string' },
    sunsetTime: { type: 'string' },
    goldenHourEvening: { type: 'string' },
    next6hMaxPrecipProb: { type: 'integer' },
    activeAlertCount: { type: 'integer' },
    savedPlanCount: { type: 'integer' },
    dataSource: { type: 'string', const: 'open-meteo' },
    lastSyncedIso: { type: 'string' },
  },
  required: [
    'cityId',
    'name',
    'region',
    'country',
    'timezone',
    'localTimeLabel',
    'condition',
    'conditionLabel',
    'unit',
    'tempC',
    'displayTemp',
    'feelsLikeC',
    'humidity',
    'windKmh',
    'windDirection',
    'pressureHpa',
    'uvIndex',
    'uvLevel',
    'aqi',
    'aqiLevel',
    'sunriseTime',
    'sunsetTime',
    'goldenHourEvening',
    'next6hMaxPrecipProb',
    'activeAlertCount',
    'savedPlanCount',
    'dataSource',
    'lastSyncedIso',
  ],
});

const FORECAST_LIST_LOCATIONS_INPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    query: { type: 'string', maxLength: 120 },
    limit: { type: 'integer', minimum: 1, maximum: 50 },
  },
});

const FORECAST_LIST_LOCATIONS_OUTPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    totalLocations: { type: 'integer' },
    liveSyncedLocations: { type: 'integer' },
    activeCityId: { type: 'string' },
    locations: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          cityId: { type: 'string' },
          name: { type: 'string' },
          region: { type: 'string' },
          country: { type: 'string' },
          latitude: { type: 'number' },
          longitude: { type: 'number' },
          condition: { type: 'string' },
          conditionLabel: { type: 'string' },
          tempC: { type: 'number' },
          aqi: { type: ['integer', 'null'] },
          uvIndex: { type: 'number' },
          activeAlertCount: { type: 'integer' },
          savedPlanCount: { type: 'integer' },
          isActive: { type: 'boolean' },
          dataSource: { type: 'string', const: 'open-meteo' },
          lastSyncedIso: { type: 'string' },
        },
        required: [
          'cityId',
          'name',
          'region',
          'country',
          'latitude',
          'longitude',
          'condition',
          'conditionLabel',
          'tempC',
          'aqi',
          'uvIndex',
          'activeAlertCount',
          'savedPlanCount',
          'isActive',
          'dataSource',
          'lastSyncedIso',
        ],
      },
    },
  },
  required: ['totalLocations', 'liveSyncedLocations', 'activeCityId', 'locations'],
});

export const BREEZY_FORECAST_OPERATIONS: readonly NimiIntegrationProviderOperation[] =
  Object.freeze([
    {
      name: BREEZY_FORECAST_GET_CURRENT_OP,
      displayName: 'Get live Open-Meteo city forecast',
      description:
        'Return live Open-Meteo meteorological conditions, temperature, wind, AQI, UV index, golden hour, next-6h rain risk, and exact UTC sync timestamp for a synced city.',
      inputSchemaJson: FORECAST_GET_CURRENT_INPUT_SCHEMA,
      outputSchemaJson: FORECAST_GET_CURRENT_OUTPUT_SCHEMA,
      effect: 'read',
      supportsCancel: false,
      retryPolicy: 'none',
    },
    {
      name: BREEZY_FORECAST_LIST_LOCATIONS_OP,
      displayName: 'List live-synced weather locations',
      description:
        'List saved locations that currently hold verified live Open-Meteo observations, including coordinates, temperature, AQI, UV, and UTC sync timestamp.',
      inputSchemaJson: FORECAST_LIST_LOCATIONS_INPUT_SCHEMA,
      outputSchemaJson: FORECAST_LIST_LOCATIONS_OUTPUT_SCHEMA,
      effect: 'read',
      supportsCancel: false,
      retryPolicy: 'none',
    },
  ]);

function resolveTargetCity(
  state: BreezyWeatherState,
  input: ForecastGetCurrentInput,
): CityWeather {
  if (input.cityId) {
    const exact = state.cities.find((c) => c.id === input.cityId);
    if (!exact) throw new Error('BREEZY_CITY_NOT_FOUND');
    return exact;
  }
  if (input.query && input.query.trim()) {
    const needle = input.query.trim().toLowerCase();
    const matched = state.cities.find((c) =>
      `${c.name} ${c.region} ${c.country}`.toLowerCase().includes(needle),
    );
    if (!matched) throw new Error('BREEZY_CITY_NOT_FOUND');
    return matched;
  }
  const active = state.cities.find((c) => c.id === state.activeCityId) ?? state.cities[0];
  if (!active) throw new Error('BREEZY_CITY_NOT_FOUND');
  return active;
}

export function selectForecastCurrentPayload(
  state: BreezyWeatherState,
  input: ForecastGetCurrentInput = {},
): ForecastGetCurrentOutput {
  const city = resolveTargetCity(state, input);
  const obs = city.observation;
  if (!obs || obs.dataSource !== 'open-meteo') {
    throw new Error('BREEZY_NO_LIVE_FORECAST');
  }

  const unit: TempUnit = input.unit === 'C' || input.unit === 'F' ? input.unit : state.units.temp;
  const next6 = obs.hourly.slice(0, 6);
  const next6hMaxPrecipProb = next6.reduce((max, h) => Math.max(max, h.precipProb), 0);
  const activeAlertCount = obs.alerts.filter((a) => !a.acknowledged).length;
  const savedPlanCount = state.savedPlans.filter((p) => p.cityId === city.id).length;

  return {
    cityId: city.id,
    name: city.name,
    region: city.region,
    country: city.country,
    timezone: obs.timezone,
    localTimeLabel: obs.localTimeLabel,
    condition: obs.condition,
    conditionLabel: obs.conditionLabel,
    unit,
    tempC: obs.currentTempC,
    displayTemp: Number(convertTemp(obs.currentTempC, unit).toFixed(1)),
    feelsLikeC: obs.feelsLikeC,
    humidity: obs.humidity,
    windKmh: obs.windKmh,
    windDirection: degreesToCompass(obs.windDeg),
    pressureHpa: obs.pressureHpa,
    uvIndex: obs.uvIndex,
    uvLevel: getUvTier(obs.uvIndex).level,
    aqi: obs.aqi ? obs.aqi.aqi : null,
    aqiLevel: obs.aqi ? getAqiTier(obs.aqi.aqi).level : null,
    sunriseTime: obs.astronomy.sunriseTime,
    sunsetTime: obs.astronomy.sunsetTime,
    goldenHourEvening: obs.astronomy.goldenHourEvening,
    next6hMaxPrecipProb,
    activeAlertCount,
    savedPlanCount,
    dataSource: obs.dataSource,
    lastSyncedIso: obs.lastSyncedIso,
  };
}

export function selectForecastLocationsPayload(
  state: BreezyWeatherState,
  input: ForecastListLocationsInput = {},
): ForecastListLocationsOutput {
  const rawLimit =
    typeof input.limit === 'number' && Number.isFinite(input.limit)
      ? Math.trunc(input.limit)
      : 50;
  const limit = Math.max(1, Math.min(50, rawLimit));
  const needle = input.query?.trim().toLowerCase() ?? '';

  const liveCities = state.cities.filter(
    (c): c is CityWeather & { readonly observation: NonNullable<CityWeather['observation']> } =>
      c.observation !== null && c.observation.dataSource === 'open-meteo',
  );

  const matched = liveCities.filter((city) => {
    if (!needle) return true;
    const hay = `${city.name} ${city.region} ${city.country} ${city.observation.conditionLabel}`.toLowerCase();
    return hay.includes(needle);
  });

  const locations: ExportedLocationSummary[] = matched.slice(0, limit).map((city) => ({
    cityId: city.id,
    name: city.name,
    region: city.region,
    country: city.country,
    latitude: city.latitude,
    longitude: city.longitude,
    condition: city.observation.condition,
    conditionLabel: city.observation.conditionLabel,
    tempC: city.observation.currentTempC,
    aqi: city.observation.aqi ? city.observation.aqi.aqi : null,
    uvIndex: city.observation.uvIndex,
    activeAlertCount: city.observation.alerts.filter((a) => !a.acknowledged).length,
    savedPlanCount: state.savedPlans.filter((p) => p.cityId === city.id).length,
    isActive: city.id === state.activeCityId,
    dataSource: city.observation.dataSource,
    lastSyncedIso: city.observation.lastSyncedIso,
  }));

  return {
    totalLocations: state.cities.length,
    liveSyncedLocations: matched.length,
    activeCityId: state.activeCityId,
    locations,
  };
}

export function dispatchBreezyForecastOperation(
  readState: () => BreezyWeatherState,
  operation: string,
  inputJson: string,
): unknown {
  let parsed: unknown = {};
  if (inputJson && inputJson.trim().length > 0) {
    try {
      parsed = JSON.parse(inputJson) as unknown;
    } catch {
      throw new Error('BREEZY_INVALID_INPUT');
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('BREEZY_INVALID_INPUT');
  }

  const obj = parsed as Record<string, unknown>;

  if (operation === BREEZY_FORECAST_GET_CURRENT_OP) {
    return selectForecastCurrentPayload(readState(), {
      cityId: typeof obj.cityId === 'string' ? obj.cityId : undefined,
      query: typeof obj.query === 'string' ? obj.query : undefined,
      unit: obj.unit === 'C' || obj.unit === 'F' ? obj.unit : undefined,
    });
  }

  if (operation === BREEZY_FORECAST_LIST_LOCATIONS_OP) {
    return selectForecastLocationsPayload(readState(), {
      query: typeof obj.query === 'string' ? obj.query : undefined,
      limit: typeof obj.limit === 'number' ? obj.limit : undefined,
    });
  }

  throw new Error('BREEZY_UNSUPPORTED_OPERATION');
}

export async function serveBreezyForecastScope(
  provider: NimiAppIntegrationProvider,
  readState: () => BreezyWeatherState,
  signal: AbortSignal,
): Promise<void> {
  const target = await provider.registerProvider({
    integrationId: BREEZY_FORECAST_INTEGRATION_ID,
    displayName: BREEZY_FORECAST_DISPLAY_NAME,
    skill:
      'Read live Open-Meteo forecasts (temperature, rain risk, AQI, UV, golden hour, sync timestamp) and list live-synced locations.',
    operations: [...BREEZY_FORECAST_OPERATIONS],
  });

  try {
    while (!signal.aborted) {
      let batch;
      try {
        batch = await provider.pollProvider({ waitMs: 25_000 });
      } catch {
        if (signal.aborted) break;
        await new Promise((resolve) => setTimeout(resolve, 1500));
        continue;
      }

      for (const call of batch.calls) {
        if (signal.aborted) return;
        let resultJson = '';
        let errorCode = '';
        try {
          if (call.targetRef !== target.targetRef) {
            throw new Error('BREEZY_TARGET_MISMATCH');
          }
          const payload = dispatchBreezyForecastOperation(
            readState,
            call.operation,
            call.inputJson,
          );
          resultJson = JSON.stringify(payload);
        } catch (cause) {
          resultJson = '';
          errorCode =
            cause instanceof Error && /^BREEZY_[A-Z_]+$/.test(cause.message)
              ? cause.message
              : 'BREEZY_OPERATION_FAILED';
        }

        if (!signal.aborted) {
          await provider
            .completeProvider({
              callId: call.callId,
              resultJson,
              errorCode,
            })
            .catch(() => undefined);
        }
      }
    }
  } finally {
    await provider
      .unregisterProvider({ targetRef: target.targetRef })
      .catch(() => undefined);
  }
}

export function resolveIntegrationProviderFromScope(
  scope: NimiAppScope,
): NimiAppIntegrationProvider | null {
  const candidate = (
    scope.client as { integration?: Partial<NimiAppIntegrationProvider> }
  ).integration;
  if (
    candidate &&
    typeof candidate.registerProvider === 'function' &&
    typeof candidate.unregisterProvider === 'function' &&
    typeof candidate.pollProvider === 'function' &&
    typeof candidate.completeProvider === 'function'
  ) {
    return candidate as NimiAppIntegrationProvider;
  }
  return null;
}

/**
 * Passively attaches to `<nimi-shell>` via App Shell 0.28.0 `snapshot` (`revoked`, `view?.scope`)
 * and serves verified live Open-Meteo forecasts only. Never clears local locations on disconnect.
 */
export function attachBreezyForecastProvider(
  options: {
    readonly shell?: NimiShellElement | null;
    readonly readState?: () => BreezyWeatherState;
  } = {},
): () => void {
  const readState = options.readState ?? (() => loadBreezyState());
  const controller = new AbortController();
  let activeController: AbortController | null = null;
  let activeScopeRef: NimiAppScope | null = null;

  const stopCurrent = (): void => {
    activeController?.abort();
    activeController = null;
    activeScopeRef = null;
  };

  const syncFromShell = (shell: NimiShellElement): void => {
    if (controller.signal.aborted) return;
    const snap = shell.snapshot;
    const scope = snap && !snap.revoked ? snap.view?.scope ?? null : null;
    if (!scope || scope.signal.aborted) {
      stopCurrent();
      return;
    }
    if (activeScopeRef === scope) return;
    stopCurrent();

    const provider = resolveIntegrationProviderFromScope(scope);
    if (!provider) return;

    const scopeController = new AbortController();
    activeController = scopeController;
    activeScopeRef = scope;

    const onScopeAbort = () => scopeController.abort();
    scope.signal.addEventListener('abort', onScopeAbort, { once: true });

    void serveBreezyForecastScope(provider, readState, scopeController.signal)
      .catch(() => undefined)
      .finally(() => {
        scope.signal.removeEventListener('abort', onScopeAbort);
        if (activeController === scopeController) {
          activeController = null;
          activeScopeRef = null;
        }
      });
  };

  const bind = (shell: NimiShellElement): void => {
    if (controller.signal.aborted) return;
    const sync = () => syncFromShell(shell);
    shell.addEventListener('nimi:ready', sync, { signal: controller.signal });
    shell.addEventListener('nimi:state-change', sync, { signal: controller.signal });
    sync();
  };

  const immediate = options.shell ?? getNimiShell();
  if (immediate) {
    bind(immediate);
  } else if (typeof document !== 'undefined') {
    void waitForNimiShell({ signal: controller.signal, timeoutMs: 15_000 }).then(
      bind,
      () => undefined,
    );
  }

  return () => {
    controller.abort();
    stopCurrent();
  };
}
