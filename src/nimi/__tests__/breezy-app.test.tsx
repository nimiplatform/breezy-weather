import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { NimiAppSessionSnapshot, NimiShellElement } from '@nimiplatform/app-shell';
import App from '@/App';
import { BREEZY_STORAGE_KEY } from '@/core/weather';
import { createPassiveNimiLifecycleController, getAccountEpoch } from '../runtime';

function createFakeShell(initial: NimiAppSessionSnapshot): {
  shell: NimiShellElement;
  emit: (next: NimiAppSessionSnapshot) => void;
} {
  const target = new EventTarget();
  let current = initial;
  const shell = {
    get snapshot() {
      return current;
    },
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
  } as unknown as NimiShellElement;
  return {
    shell,
    emit: (next) => {
      current = next;
      target.dispatchEvent(new Event('nimi:state-change'));
    },
  };
}

function makeSnapshot(overrides: Partial<NimiAppSessionSnapshot> = {}): NimiAppSessionSnapshot {
  return {
    identity: { status: 'signed-in', viewKey: 'weather-view-a' },
    revoked: false,
    view: { viewKey: 'weather-view-a', scope: { signal: new AbortController().signal } as never },
    ...overrides,
  } as unknown as NimiAppSessionSnapshot;
}

describe('Breezy Weather (Open-Meteo Edition) UI & Shell 0.28.0 lifecycle', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.removeItem(BREEZY_STORAGE_KEY);
  });

  it('shows honest offline/error state with ZERO fabricated weather when Open-Meteo is unreachable', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network offline'));
    render(<App />);
    expect(await screen.findByTestId('bw-no-live-data')).toBeInTheDocument();
    expect(await screen.findByText(/Unable to reach Open-Meteo/i)).toBeInTheDocument();
    expect(screen.queryByText(/Offline Snapshot/i)).not.toBeInTheDocument();
  });

  it('fetches live Open-Meteo telemetry and visibly displays Source: Open-Meteo and exact UTC timestamp', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/v1/forecast')) {
        return new Response(
          JSON.stringify({
            timezone: 'Asia/Tokyo',
            current: {
              time: '2026-12-23T15:00',
              temperature_2m: 13.5,
              relative_humidity_2m: 60,
              apparent_temperature: 12.1,
              is_day: 1,
              weather_code: 1,
              cloud_cover: 20,
              surface_pressure: 1019,
              wind_speed_10m: 11,
              wind_direction_10m: 180,
              wind_gusts_10m: 18,
            },
            hourly: {
              time: ['2026-12-23T15:00', '2026-12-23T16:00'],
              temperature_2m: [13.5, 12.8],
              apparent_temperature: [12.1, 11.4],
              precipitation_probability: [5, 10],
              precipitation: [0, 0],
              weather_code: [1, 2],
              wind_speed_10m: [11, 10],
              wind_direction_10m: [180, 185],
              relative_humidity_2m: [60, 62],
              uv_index: [2.4, 1.1],
              visibility: [22000, 22000],
            },
            daily: {
              time: ['2026-12-23'],
              weather_code: [1],
              temperature_2m_max: [15],
              temperature_2m_min: [6],
              sunrise: ['2026-12-23T06:58'],
              sunset: ['2026-12-23T16:48'],
              uv_index_max: [4.1],
              precipitation_sum: [0],
              precipitation_probability_max: [10],
              wind_speed_10m_max: [18],
            },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify({
          current: { us_aqi: 29, pm2_5: 6.4, pm10: 12.1, ozone: 48, nitrogen_dioxide: 15, sulphur_dioxide: 2, carbon_monoxide: 220 },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    });

    render(<App />);
    await waitFor(() => {
      expect(screen.getByTestId('bw-source-badge')).toHaveTextContent('Source: Open-Meteo');
    });
    expect(screen.getByTestId('bw-last-synced')).toHaveTextContent(/Last updated \(UTC\): \d{4}-\d{2}-\d{2}T/);
    expect(screen.getByText('Mainly Clear')).toBeInTheDocument();
  });

  it('preserves state on transient disconnect (view === null) and advances epoch on account switch & revocation', () => {
    const { shell, emit } = createFakeShell(makeSnapshot());
    const onTransientDisconnect = vi.fn();
    const onAccountSessionCleared = vi.fn();
    const before = getAccountEpoch();

    const ctrl = createPassiveNimiLifecycleController({
      shell,
      onTransientDisconnect,
      onAccountSessionCleared,
    });

    emit(makeSnapshot({ view: null, revoked: false }));
    expect(onTransientDisconnect).toHaveBeenCalledTimes(1);
    expect(onAccountSessionCleared).not.toHaveBeenCalled();
    expect(getAccountEpoch()).toBe(before);

    emit(
      makeSnapshot({
        identity: { status: 'signed-in', viewKey: 'weather-view-b' } as never,
        view: { viewKey: 'weather-view-b', scope: { signal: new AbortController().signal } as never },
      }),
    );
    expect(onAccountSessionCleared).toHaveBeenCalledWith('account-switch');
    expect(getAccountEpoch()).toBe(before + 1);

    emit(makeSnapshot({ revoked: true, view: null }));
    expect(onAccountSessionCleared).toHaveBeenCalledWith('revoked');
    expect(ctrl.isRevocationLatched()).toBe(true);
    expect(getAccountEpoch()).toBe(before + 2);
    ctrl.dispose();
  });
});
