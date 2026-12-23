import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  computeDewPointC,
  createSavedLocation,
  createStarterState,
  exportStateAsJson,
  exportWeatherLogAsCsv,
  fetchOpenMeteoCityUpdate,
  importStateFromJson,
  importWeatherLogFromCsv,
  mapWmoCodeToCondition,
  searchOpenMeteoLocations,
  validateImportedState,
} from '../weather';

describe('Open-Meteo real HTTP schema, geocoding, and zero-mock integrity', () => {
  let serverUrl = '';
  let closeServer: () => Promise<void>;

  beforeAll(async () => {
    const server = createServer((req, res) => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      res.setHeader('content-type', 'application/json');

      if (url.pathname === '/v1/search') {
        res.end(
          JSON.stringify({
            results: [
              {
                id: 1850147,
                name: 'Tokyo',
                admin1: 'Tokyo',
                country: 'Japan',
                latitude: 35.6895,
                longitude: 139.6917,
                timezone: 'Asia/Tokyo',
              },
            ],
          }),
        );
        return;
      }

      if (url.pathname === '/v1/forecast') {
        const hours = Array.from({ length: 24 }, (_, idx) => `2026-12-23T${String(idx).padStart(2, '0')}:00`);
        res.end(
          JSON.stringify({
            timezone: 'Asia/Tokyo',
            current: {
              time: '2026-12-23T14:00',
              temperature_2m: 12.4,
              relative_humidity_2m: 58,
              apparent_temperature: 10.9,
              is_day: 1,
              weather_code: 2,
              cloud_cover: 42,
              surface_pressure: 1018.2,
              wind_speed_10m: 16.4,
              wind_direction_10m: 225,
              wind_gusts_10m: 28.1,
            },
            hourly: {
              time: hours,
              temperature_2m: hours.map((_, i) => 8 + (i % 8)),
              apparent_temperature: hours.map((_, i) => 7 + (i % 8)),
              precipitation_probability: hours.map((_, i) => (i === 16 ? 35 : 10)),
              precipitation: hours.map(() => 0),
              weather_code: hours.map(() => 2),
              wind_speed_10m: hours.map(() => 14),
              wind_direction_10m: hours.map(() => 220),
              relative_humidity_2m: hours.map(() => 55),
              uv_index: hours.map((_, i) => (i >= 10 && i <= 14 ? 4.2 : 0)),
              visibility: hours.map(() => 24140),
            },
            daily: {
              time: ['2026-12-23', '2026-12-24', '2026-12-25'],
              weather_code: [2, 61, 0],
              temperature_2m_max: [14.2, 11.4, 13.0],
              temperature_2m_min: [5.1, 4.3, 3.8],
              sunrise: ['2026-12-23T06:48', '2026-12-24T06:49', '2026-12-25T06:49'],
              sunset: ['2026-12-23T16:32', '2026-12-24T16:33', '2026-12-25T16:34'],
              uv_index_max: [4.2, 2.5, 4.6],
              precipitation_sum: [0, 6.4, 0],
              precipitation_probability_max: [20, 75, 5],
              wind_speed_10m_max: [22, 31, 15],
            },
          }),
        );
        return;
      }

      if (url.pathname === '/v1/air-quality') {
        res.end(
          JSON.stringify({
            current: {
              us_aqi: 34,
              pm2_5: 8.2,
              pm10: 14.5,
              ozone: 52,
              nitrogen_dioxide: 19,
              sulphur_dioxide: 3,
              carbon_monoxide: 240,
              alder_pollen: null,
              birch_pollen: null,
              grass_pollen: null,
              mugwort_pollen: null,
              olive_pollen: null,
              ragweed_pollen: null,
            },
          }),
        );
        return;
      }

      res.statusCode = 404;
      res.end(JSON.stringify({ error: 'Not found' }));
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address() as AddressInfo;
    serverUrl = `http://127.0.0.1:${addr.port}`;
    closeServer = () => new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  });

  afterAll(async () => {
    await closeServer();
  });

  it('starts with pending saved coordinates and ZERO fabricated weather observations', () => {
    const starter = createStarterState();
    expect(starter.cities.length).toBeGreaterThan(0);
    for (const city of starter.cities) {
      expect(city.observation).toBeNull();
      expect(city.syncStatus).toBe('pending');
    }
  });

  it('searches real locations via Open-Meteo Geocoding API and fetches live forecast + AQI', async () => {
    const hits = await searchOpenMeteoLocations('Tokyo', {
      endpoints: { geocodingOrigin: serverUrl },
    });
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({
      name: 'Tokyo',
      country: 'Japan',
      latitude: 35.6895,
      longitude: 139.6917,
    });

    const hit = hits[0];
    const loc = createSavedLocation({
      name: hit.name,
      region: hit.region,
      country: hit.country,
      latitude: hit.latitude,
      longitude: hit.longitude,
      timezone: hit.timezone,
    });
    const fixedNow = () => new Date('2026-12-23T06:30:00.000Z');
    const synced = await fetchOpenMeteoCityUpdate(loc, fetch, {
      endpoints: { forecastOrigin: serverUrl, airQualityOrigin: serverUrl },
      now: fixedNow,
    });

    expect(synced.syncStatus).toBe('live');
    expect(synced.observation?.dataSource).toBe('open-meteo');
    expect(synced.observation?.lastSyncedIso).toBe('2026-12-23T06:30:00.000Z');
    expect(synced.observation?.currentTempC).toBe(12.4);
    expect(synced.observation?.aqi?.aqi).toBe(34);
    expect(synced.observation?.visibilityKm).toBe(24.1);
    expect(synced.observation?.pollen.available).toBe(false);
    expect(synced.observation?.daily).toHaveLength(3);
    expect(synced.observation?.dewPointC).toBe(computeDewPointC(12.4, 58));

    const csv = exportWeatherLogAsCsv(synced, { temp: 'C', wind: 'km/h', pressure: 'hPa' });
    expect(csv).toContain('2026-12-23T06:30:00.000Z');
    expect(csv).toContain('open-meteo');
    const parsedCsv = importWeatherLogFromCsv(csv);
    expect(parsedCsv.cityName).toBe('Tokyo');
    expect(parsedCsv.dailyCount).toBe(3);

    const json = exportStateAsJson({
      ...createStarterState(),
      activeCityId: synced.id,
      cities: [synced],
    });
    const restored = importStateFromJson(json);
    expect(restored.cities[0].observation?.lastSyncedIso).toBe('2026-12-23T06:30:00.000Z');
  });

  it('rejects legacy fabricated offline-observatory observations on import', () => {
    const validated = validateImportedState({
      version: 1,
      activeCityId: 'c1',
      cities: [
        {
          id: 'c1',
          name: 'Legacy Fake City',
          latitude: 10,
          longitude: 20,
          observation: {
            dataSource: 'offline-observatory',
            lastSyncedIso: '2025-01-01T00:00:00.000Z',
            currentTempC: 22,
            hourly: [],
            daily: [],
            astronomy: {},
            pollen: {},
          },
        },
      ],
    });
    expect(validated).not.toBeNull();
    expect(validated?.cities[0].observation).toBeNull();
    expect(validated?.cities[0].syncStatus).toBe('pending');
  });

  it('maps WMO weather codes cleanly', () => {
    expect(mapWmoCodeToCondition(0, true).condition).toBe('clear-day');
    expect(mapWmoCodeToCondition(65, true).label).toBe('Heavy Rain');
    expect(mapWmoCodeToCondition(95, true).condition).toBe('thunder');
  });
});
