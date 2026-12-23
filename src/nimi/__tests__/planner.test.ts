import { describe, expect, it, vi } from 'vitest';
import { createStarterState } from '@/core/weather';
import type { CityWeather } from '@/core/types';
import { parseWeatherPlanResponse, streamWeatherPlan } from '../planner';
import { advanceAccountEpoch } from '../runtime';

function makeLiveCity(): CityWeather {
  const base = createStarterState().cities[0];
  return {
    ...base,
    syncStatus: 'live',
    observation: {
      timezone: 'Asia/Tokyo',
      localTimeLabel: '2026-12-23 14:00',
      isNight: false,
      condition: 'clear-day',
      conditionLabel: 'Clear Sky',
      currentTempC: 16,
      feelsLikeC: 15,
      dewPointC: 6,
      humidity: 50,
      pressureHpa: 1020,
      visibilityKm: 24,
      cloudCover: 10,
      windKmh: 10,
      windGustKmh: 16,
      windDeg: 90,
      uvIndex: 4,
      aqi: { aqi: 24, pm25: 5, pm10: 10, o3: 40, no2: 12, so2: 2, co: 200 },
      pollen: { available: false, tree: 0, grass: 0, weed: 0, dominantSource: 'N/A', advisory: 'N/A' },
      astronomy: {
        sunriseTime: '06:50',
        sunsetTime: '16:55',
        currentTime: '14:00',
        goldenHourMorning: '06:50–07:45',
        goldenHourEvening: '16:00–16:55',
        moonPhaseFraction: 0.5,
        moonIllumination: 100,
        moonPhaseName: 'Full Moon',
      },
      hourly: [],
      daily: [],
      alerts: [],
      dataSource: 'open-meteo',
      lastSyncedIso: '2026-12-23T06:15:00.000Z',
    },
  };
}

describe('AI Outdoor & Weather Planner (App Shell 0.28.0 epoch guard)', () => {
  it('refuses to generate a plan when city has no live Open-Meteo observation', async () => {
    const starter = createStarterState();
    const result = await streamWeatherPlan({
      city: starter.cities[0],
      units: starter.units,
      userPrompt: 'Plan an evening walk',
    });
    expect(result.status).toBe('failed');
  });

  it('cancels async write-back when monotonic accountEpoch advances mid-request', async () => {
    const city = makeLiveCity();
    const result = await streamWeatherPlan({
      city,
      units: { temp: 'C', wind: 'km/h', pressure: 'hPa' },
      userPrompt: 'Plan sunset walk',
      requireRuntimeFn: async () => {
        advanceAccountEpoch();
        return {
          ok: true,
          scope: {
            signal: new AbortController().signal,
            client: { ai: { text: { streamTurn: vi.fn() } } },
          },
        } as never;
      },
    });
    expect(result.status).toBe('cancelled');
  });

  it('parses structured fenced JSON plans cleanly', () => {
    const city = makeLiveCity();
    const parsed = parseWeatherPlanResponse(
      '```json\n{"planTitle":"Sunset Walk","bestWindow":"16:00-17:00","weatherSummary":"Clear and mild.","clothingLayers":["Light wool sweater","Windbreaker"],"gearChecklist":["Camera","Water bottle"],"cautions":["Chilly after sunset"]}\n```',
      city,
      city.observation!,
    );
    expect(parsed?.planTitle).toBe('Sunset Walk');
    expect(parsed?.clothingLayers).toHaveLength(2);
    expect(parsed?.gearChecklist).toHaveLength(2);
  });
});
