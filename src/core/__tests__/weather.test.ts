import { describe, expect, it } from 'vitest';
import {
  celsiusToFahrenheit,
  computeDaylightProgress,
  convertPressure,
  convertWind,
  createCustomCityWeather,
  createStarterState,
  degreesToCompass,
  describeMoonPhase,
  exportStateAsJson,
  exportWeatherLogAsCsv,
  fahrenheitToCelsius,
  formatPressure,
  formatTemp,
  formatWind,
  getAqiTier,
  getPollenLevelLabel,
  getUvTier,
  importStateFromJson,
  importWeatherLogFromCsv,
  mapWmoCodeToCondition,
} from '@/core/weather';

describe('Breezy Weather core meteorology engine', () => {
  it('converts °C/°F, wind speeds (km/h, mph, m/s), pressure (hPa, inHg), and compass bearings accurately', () => {
    expect(celsiusToFahrenheit(0)).toBeCloseTo(32, 5);
    expect(celsiusToFahrenheit(25)).toBeCloseTo(77, 5);
    expect(fahrenheitToCelsius(68)).toBeCloseTo(20, 5);
    expect(formatTemp(22, 'C')).toBe('22°C');
    expect(formatTemp(22, 'F')).toBe('72°F');

    expect(convertWind(36, 'km/h')).toBe(36);
    expect(convertWind(36, 'm/s')).toBeCloseTo(10, 4);
    expect(convertWind(100, 'mph')).toBeCloseTo(62.1371, 3);
    expect(formatWind(36, 'm/s')).toBe('10.0 m/s');
    expect(formatWind(26, 'mph')).toBe('16 mph');

    expect(convertPressure(1013.25, 'inHg')).toBeCloseTo(29.9213, 3);
    expect(formatPressure(1018, 'hPa')).toBe('1018 hPa');
    expect(formatPressure(1013.25, 'inHg')).toBe('29.92 inHg');

    expect(degreesToCompass(0)).toBe('N');
    expect(degreesToCompass(90)).toBe('E');
    expect(degreesToCompass(225)).toBe('SW');
    expect(degreesToCompass(359)).toBe('N');
  });

  it('classifies AQI EPA health tiers, UV protection tiers, and pollen levels', () => {
    expect(getAqiTier(24).level).toBe('Good');
    expect(getAqiTier(78).level).toBe('Moderate');
    expect(getAqiTier(128).level).toBe('Sensitive');
    expect(getAqiTier(175).level).toBe('Unhealthy');
    expect(getAqiTier(250).level).toBe('Very Unhealthy');
    expect(getAqiTier(340).level).toBe('Hazardous');

    expect(getUvTier(1.5).level).toBe('Low');
    expect(getUvTier(4.2).level).toBe('Moderate');
    expect(getUvTier(6.8).level).toBe('High');
    expect(getUvTier(9.5).level).toBe('Very High');
    expect(getUvTier(11.4).level).toBe('Extreme');

    expect(getPollenLevelLabel(0)).toBe('None');
    expect(getPollenLevelLabel(2)).toBe('Moderate');
    expect(getPollenLevelLabel(4)).toBe('Very High');
  });

  it('computes sun-arc daylight progress, coordinates, and moon phases accurately', () => {
    const noon = computeDaylightProgress({
      sunriseTime: '06:00',
      sunsetTime: '18:00',
      currentTime: '12:00',
      goldenHourMorning: '06:00 – 06:45',
      goldenHourEvening: '17:15 – 18:00',
      moonPhaseFraction: 0.5,
      moonIllumination: 100,
      moonPhaseName: 'Full Moon',
    });
    expect(noon.isDaylight).toBe(true);
    expect(noon.progress).toBeCloseTo(0.5, 4);
    expect(noon.daylightMinutes).toBe(720);
    expect(noon.formattedDaylight).toBe('12h 00m');
    expect(noon.sunX).toBeCloseTo(160, 1);
    expect(noon.sunY).toBeCloseTo(28, 1);

    const night = computeDaylightProgress({
      sunriseTime: '06:04',
      sunsetTime: '20:52',
      currentTime: '22:10',
      goldenHourMorning: '06:04 – 07:15',
      goldenHourEvening: '19:35 – 20:52',
      moonPhaseFraction: 0.66,
      moonIllumination: 77,
      moonPhaseName: 'Waning Gibbous',
    });
    expect(night.isDaylight).toBe(false);
    expect(night.progress).toBe(1);
    expect(night.remainingMinutes).toBe(0);
    expect(night.sunY).toBeGreaterThan(104);

    expect(describeMoonPhase(0)).toEqual({ name: 'New Moon', illumination: 0 });
    expect(describeMoonPhase(0.5)).toEqual({ name: 'Full Moon', illumination: 100 });
    expect(describeMoonPhase(0.25).name).toBe('First Quarter');
  });

  it('preloads 5 distinct cities and generates deterministic offline custom cities + WMO mappings', () => {
    const starter = createStarterState();
    expect(starter.cities.map((c) => c.name)).toEqual([
      'Tokyo',
      'San Francisco',
      'Zurich',
      'Reykjavik',
      'Shanghai',
    ]);
    for (const city of starter.cities) {
      expect(city.hourly).toHaveLength(24);
      expect(city.daily).toHaveLength(10);
    }

    const parisA = createCustomCityWeather({
      name: 'Paris',
      region: 'Île-de-France',
      country: 'France',
      latitude: 48.8566,
      longitude: 2.3522,
    });
    const parisB = createCustomCityWeather({
      name: 'Paris',
      region: 'Île-de-France',
      country: 'France',
      latitude: 48.8566,
      longitude: 2.3522,
    });
    expect(parisA.id).toBe(parisB.id);
    expect(parisA.currentTempC).toBe(parisB.currentTempC);
    expect(parisA.hourly).toHaveLength(24);
    expect(parisA.daily).toHaveLength(10);

    expect(mapWmoCodeToCondition(0, true).condition).toBe('clear-day');
    expect(mapWmoCodeToCondition(0, false).condition).toBe('clear-night');
    expect(mapWmoCodeToCondition(63, true).condition).toBe('rain');
    expect(mapWmoCodeToCondition(95, true).condition).toBe('thunder');
  });

  it('exports and imports JSON snapshots and CSV weather logs with fail-closed validation', () => {
    const starter = createStarterState();
    const json = exportStateAsJson(starter);
    const restored = importStateFromJson(json);
    expect(restored.cities).toHaveLength(5);
    expect(restored.activeCityId).toBe('city-tokyo');
    expect(restored.savedPlans).toHaveLength(1);

    expect(() => importStateFromJson('{bad')).toThrow('Invalid JSON');
    expect(() => importStateFromJson('{"cities":[]}')).toThrow('missing valid Breezy Weather');

    const tokyo = starter.cities[0];
    const csvC = exportWeatherLogAsCsv(tokyo, starter.units);
    const parsedC = importWeatherLogFromCsv(csvC);
    expect(parsedC.cityName).toBe('Tokyo');
    expect(parsedC.hourlyCount).toBe(24);
    expect(parsedC.dailyCount).toBe(10);

    const csvF = exportWeatherLogAsCsv(tokyo, { temp: 'F', wind: 'mph', pressure: 'inHg' });
    const parsedF = importWeatherLogFromCsv(csvF);
    expect(parsedF.avgTempC).toBeCloseTo(parsedC.avgTempC, 0);

    expect(() => importWeatherLogFromCsv('only_header')).toThrow('header row');
  });
});
