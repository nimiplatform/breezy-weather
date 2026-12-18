import { afterEach, describe, expect, it, vi } from 'vitest';
import type { NimiAppIntegrationProvider } from '@nimiplatform/sdk/app';
import { createStarterState } from '@/core/weather';
import {
  BREEZY_FORECAST_GET_CURRENT_OP,
  BREEZY_FORECAST_INTEGRATION_ID,
  BREEZY_FORECAST_LIST_LOCATIONS_OP,
  BREEZY_FORECAST_OPERATIONS,
  dispatchBreezyForecastOperation,
  resolveIntegrationProviderFromScope,
  selectForecastCurrentPayload,
  selectForecastLocationsPayload,
  serveBreezyForecastScope,
} from '@/nimi/forecast-provider';
import {
  guardNimiIntegrationRuntime,
  setRequireRuntimeOverride,
  type RequireRuntimeFn,
} from '@/nimi/runtime';

describe('Breezy Weather cross-app integration provider (breezy_weather.forecast.v1)', () => {
  afterEach(() => {
    setRequireRuntimeOverride(null);
  });

  it('declares forecast.get_current and forecast.list_locations with retryPolicy none and supportsCancel false', () => {
    expect(BREEZY_FORECAST_INTEGRATION_ID).toBe(
      'io.github.nimiplatform.breezy_weather.forecast.v1',
    );
    expect(BREEZY_FORECAST_OPERATIONS.map((op) => op.name)).toEqual([
      BREEZY_FORECAST_GET_CURRENT_OP,
      BREEZY_FORECAST_LIST_LOCATIONS_OP,
    ]);
    for (const op of BREEZY_FORECAST_OPERATIONS) {
      expect(op.effect).toBe('read');
      expect(op.retryPolicy).toBe('none');
      expect(op.supportsCancel).toBe(false);
    }
  });

  it('omits action when calling requireNimiRuntime for integration operations', async () => {
    const spy = vi.fn<RequireRuntimeFn>(async () => ({
      ok: false as const,
      reason: 'disconnected' as const,
      reasonCode: 'NIMI_CONNECTION_REQUIRED' as const,
      prompted: false,
    }));
    setRequireRuntimeOverride(spy);

    await guardNimiIntegrationRuntime({
      feature: 'Breezy Weather Forecast Integration',
      silent: true,
    });

    expect(spy).toHaveBeenCalledTimes(1);
    const arg = spy.mock.calls[0]?.[0];
    expect(arg).toEqual({
      feature: 'Breezy Weather Forecast Integration',
      silent: true,
    });
    expect('action' in (arg ?? {})).toBe(false);
  });

  it('selects forecast.get_current and forecast.list_locations payloads accurately', () => {
    const state = createStarterState();

    const activeCurrent = selectForecastCurrentPayload(state);
    expect(activeCurrent).toMatchObject({
      cityId: 'city-tokyo',
      name: 'Tokyo',
      unit: 'C',
      tempC: 22,
      aqiLevel: 'Good',
      uvLevel: 'High',
      savedPlanCount: 1,
    });

    const zurichF = selectForecastCurrentPayload(state, { query: 'Zurich', unit: 'F' });
    expect(zurichF.name).toBe('Zurich');
    expect(zurichF.unit).toBe('F');
    expect(zurichF.displayTemp).toBeCloseTo(53.6, 1);

    const locations = selectForecastLocationsPayload(state, { limit: 3 });
    expect(locations.totalLocations).toBe(5);
    expect(locations.locations).toHaveLength(3);
    expect(locations.locations[0].isActive).toBe(true);
  });

  it('serves registered calls over direct scope.client.integration and unregisters on abort', async () => {
    const state = createStarterState();
    const controller = new AbortController();
    const completedCalls: Array<{ callId: string; resultJson: string; errorCode: string }> = [];

    let pollCount = 0;
    const registerProvider = vi.fn(async () => ({ targetRef: 'target-bw-1' }));
    const unregisterProvider = vi.fn(async () => ({}));
    const pollProvider = vi.fn(async () => {
      pollCount += 1;
      if (pollCount === 1) {
        return {
          calls: [
            {
              callId: 'call-1',
              targetRef: 'target-bw-1',
              operation: BREEZY_FORECAST_GET_CURRENT_OP,
              inputJson: '{"query":"Reykjavik"}',
            },
            {
              callId: 'call-2',
              targetRef: 'target-bw-1',
              operation: BREEZY_FORECAST_LIST_LOCATIONS_OP,
              inputJson: '{"query":"Japan"}',
            },
            {
              callId: 'call-3',
              targetRef: 'target-bw-1',
              operation: 'forecast.unknown',
              inputJson: '{}',
            },
          ],
          canceledCallIds: [],
        };
      }
      controller.abort();
      return { calls: [], canceledCallIds: [] };
    });
    const completeProvider = vi.fn(
      async (req: { callId: string; resultJson: string; errorCode: string }) => {
        completedCalls.push(req);
        return {};
      },
    );

    const provider = {
      registerProvider,
      unregisterProvider,
      pollProvider,
      completeProvider,
    } as unknown as NimiAppIntegrationProvider;

    const resolved = resolveIntegrationProviderFromScope({
      signal: controller.signal,
      client: { integration: provider },
    } as never);
    expect(resolved).toBe(provider);

    await serveBreezyForecastScope(provider, () => state, controller.signal);

    expect(provider.registerProvider).toHaveBeenCalledWith(
      expect.objectContaining({
        integrationId: BREEZY_FORECAST_INTEGRATION_ID,
      }),
    );
    expect(completedCalls).toHaveLength(3);

    const reykjavik = JSON.parse(completedCalls[0].resultJson) as {
      name: string;
      condition: string;
    };
    expect(reykjavik.name).toBe('Reykjavik');
    expect(reykjavik.condition).toBe('clear-night');
    expect(completedCalls[0].errorCode).toBe('');

    const japanList = JSON.parse(completedCalls[1].resultJson) as {
      locations: Array<{ name: string }>;
    };
    expect(japanList.locations).toHaveLength(1);
    expect(japanList.locations[0].name).toBe('Tokyo');

    expect(completedCalls[2].errorCode).toBe('BREEZY_UNSUPPORTED_OPERATION');
    expect(provider.unregisterProvider).toHaveBeenCalledWith({ targetRef: 'target-bw-1' });
  });

  it('rejects malformed input JSON with BREEZY_INVALID_INPUT', () => {
    const state = createStarterState();
    expect(() =>
      dispatchBreezyForecastOperation(() => state, BREEZY_FORECAST_GET_CURRENT_OP, '{broken'),
    ).toThrow('BREEZY_INVALID_INPUT');
  });
});
