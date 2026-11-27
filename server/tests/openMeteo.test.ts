import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearOpenMeteoCache,
  computeBestOutdoorWindow,
  fetchLiveAirQuality,
  searchLocations,
} from '../src/services/airQualityService.js';

describe('Open-Meteo service & TTL caching', () => {
  afterEach(() => {
    clearOpenMeteoCache();
    vi.unstubAllGlobals();
  });

  it('returns cautious guidance on bestOutdoorWindow when PM2.5 exceeds 55 µg/m³', () => {
    const window = computeBestOutdoorWindow([
      { time: '2026-11-27T07:00', pm25: 180, usAqi: 230 },
      { time: '2026-11-27T13:00', pm25: 90, usAqi: 170 },
      { time: '2026-11-27T14:00', pm25: 85, usAqi: 165 },
      { time: '2026-11-27T15:00', pm25: 95, usAqi: 172 },
    ]);

    expect(window).not.toBeNull();
    expect(window?.startHour).toBe('13:00');
    expect(window?.note).toContain('N95');
    expect(
      computeBestOutdoorWindow([{ time: '2026-11-27T07:00', pm25: 50, usAqi: 120 }]),
    ).toBeNull();
  });

  it('caches geocoding and air quality results across repeated calls to minimize upstream traffic', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('geocoding-api.open-meteo.com')) {
        return new Response(
          JSON.stringify({
            results: [
              {
                id: 1261481,
                name: 'New Delhi',
                admin1: 'Delhi',
                country: 'India',
                country_code: 'IN',
                latitude: 28.6139,
                longitude: 77.209,
                timezone: 'Asia/Kolkata',
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes('air-quality-api.open-meteo.com')) {
        return new Response(
          JSON.stringify({
            timezone: 'Asia/Kolkata',
            current: {
              time: '2026-11-27T12:00',
              us_aqi: 240,
              european_aqi: 110,
              pm2_5: 140,
              pm10: 210,
              nitrogen_dioxide: 48,
              ozone: 32,
            },
            hourly: {
              time: [
                '2026-11-27T12:00',
                '2026-11-27T13:00',
                '2026-11-27T14:00',
                '2026-11-27T15:00',
              ],
              pm2_5: [140, 100, 95, 105],
              us_aqi: [240, 190, 185, 195],
            },
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({
          current: {
            temperature_2m: 19.5,
            relative_humidity_2m: 62,
            wind_speed_10m: 5.5,
          },
        }),
        { status: 200 },
      );
    });

    vi.stubGlobal('fetch', fetchMock);

    const firstSearch = await searchLocations('New Delhi');
    const secondSearch = await searchLocations('new delhi');
    expect(firstSearch).toHaveLength(1);
    expect(secondSearch).toHaveLength(1);
    // Only 1 upstream call for both searches thanks to cache
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const firstAq = await fetchLiveAirQuality(28.6139, 77.209, {
      name: 'New Delhi',
      country: 'India',
    });
    const secondAq = await fetchLiveAirQuality(28.6139, 77.209, {
      name: 'New Delhi',
      country: 'India',
    });
    expect(firstAq.current.usAqi).toBe(240);
    expect(secondAq.current.pm25).toBe(140);
    // 1 geocoding + 2 parallel AQ/weather = 3 total fetch calls even after repeated AQ call
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
