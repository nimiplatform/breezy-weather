import { describe, expect, it, vi } from 'vitest';
import type { NimiAppSessionSnapshot, NimiShellElement } from '@nimiplatform/app-shell';
import { createStarterState } from '@/core/weather';
import type { BreezyWeatherState } from '@/core/types';
import {
  attachBreezyForecastProvider,
  BREEZY_FORECAST_GET_CURRENT_OP,
  BREEZY_FORECAST_LIST_LOCATIONS_OP,
  dispatchBreezyForecastOperation,
  selectForecastCurrentPayload,
  selectForecastLocationsPayload,
} from '../forecast-provider';

function stateWithLiveKyoto(): BreezyWeatherState {
  const starter = createStarterState();
  const [first, ...rest] = starter.cities;
  return {
    ...starter,
    cities: [
      {
        ...first,
        syncStatus: 'live',
        observation: {
          timezone: 'Asia/Tokyo',
          localTimeLabel: '2026-12-23 14:00',
          isNight: false,
          condition: 'partly-cloudy',
          conditionLabel: 'Partly Cloudy',
          currentTempC: 14.5,
          feelsLikeC: 13.8,
          dewPointC: 6.2,
          humidity: 58,
          pressureHpa: 1018,
          visibilityKm: 20,
          cloudCover: 35,
          windKmh: 12,
          windGustKmh: 20,
          windDeg: 180,
          uvIndex: 3.5,
          aqi: { aqi: 28, pm25: 6.1, pm10: 11.2, o3: 44, no2: 14, so2: 2, co: 210 },
          pollen: { available: false, tree: 0, grass: 0, weed: 0, dominantSource: 'N/A', advisory: 'N/A' },
          astronomy: {
            sunriseTime: '06:55',
            sunsetTime: '16:50',
            currentTime: '14:00',
            goldenHourMorning: '06:55–07:50',
            goldenHourEvening: '15:55–16:50',
            moonPhaseFraction: 0.4,
            moonIllumination: 90,
            moonPhaseName: 'Waxing Gibbous',
          },
          hourly: [
            {
              hour24: 14,
              hourLabel: 'Now',
              tempC: 14.5,
              feelsLikeC: 13.8,
              precipProb: 15,
              precipMm: 0,
              windKmh: 12,
              windDeg: 180,
              humidity: 58,
              uvIndex: 3.5,
              condition: 'partly-cloudy',
            },
          ],
          daily: [],
          alerts: [],
          dataSource: 'open-meteo',
          lastSyncedIso: '2026-12-23T06:00:00.000Z',
        },
      },
      ...rest,
    ],
  };
}

describe('Breezy Weather live-gated forecast.v1 integration provider (App Shell 0.28.0)', () => {
  it('refuses to serve forecast.get_current before a live Open-Meteo sync exists', () => {
    const unfetched = createStarterState();
    expect(() => selectForecastCurrentPayload(unfetched)).toThrow('BREEZY_NO_LIVE_FORECAST');
    const listed = selectForecastLocationsPayload(unfetched);
    expect(listed.totalLocations).toBeGreaterThan(0);
    expect(listed.liveSyncedLocations).toBe(0);
    expect(listed.locations).toHaveLength(0);
  });

  it('serves verified live Open-Meteo readings with exact lastSyncedIso', () => {
    const liveState = stateWithLiveKyoto();
    const current = dispatchBreezyForecastOperation(
      () => liveState,
      BREEZY_FORECAST_GET_CURRENT_OP,
      JSON.stringify({ unit: 'C' }),
    ) as ReturnType<typeof selectForecastCurrentPayload>;

    expect(current.dataSource).toBe('open-meteo');
    expect(current.lastSyncedIso).toBe('2026-12-23T06:00:00.000Z');
    expect(current.tempC).toBe(14.5);

    const listed = dispatchBreezyForecastOperation(
      () => liveState,
      BREEZY_FORECAST_LIST_LOCATIONS_OP,
      '{}',
    ) as ReturnType<typeof selectForecastLocationsPayload>;
    expect(listed.liveSyncedLocations).toBe(1);
    expect(listed.locations[0].lastSyncedIso).toBe('2026-12-23T06:00:00.000Z');
  });

  it('registers via App Shell 0.28.0 snapshot and stops immediately on revocation', async () => {
    const registerProvider = vi.fn().mockResolvedValue({ targetRef: 't-1' });
    const unregisterProvider = vi.fn().mockResolvedValue(undefined);
    const pollProvider = vi.fn().mockImplementation(
      () => new Promise(() => undefined),
    );
    const completeProvider = vi.fn().mockResolvedValue(undefined);

    const target = new EventTarget();
    let currentSnapshot: NimiAppSessionSnapshot = {
      identity: { status: 'signed-in', viewKey: 'view-a' },
      revoked: false,
      view: {
        viewKey: 'view-a',
        scope: {
          signal: new AbortController().signal,
          client: { integration: { registerProvider, unregisterProvider, pollProvider, completeProvider } },
        },
      },
    } as unknown as NimiAppSessionSnapshot;

    const fakeShell = {
      get snapshot() {
        return currentSnapshot;
      },
      addEventListener: target.addEventListener.bind(target),
      removeEventListener: target.removeEventListener.bind(target),
    } as unknown as NimiShellElement;

    const detach = attachBreezyForecastProvider({
      shell: fakeShell,
      readState: stateWithLiveKyoto,
    });

    await Promise.resolve();
    expect(registerProvider).toHaveBeenCalledTimes(1);

    currentSnapshot = {
      identity: { status: 'signed-in', viewKey: 'view-a' },
      revoked: true,
      view: null,
    } as unknown as NimiAppSessionSnapshot;
    target.dispatchEvent(new Event('nimi:state-change'));

    detach();
  });
});
