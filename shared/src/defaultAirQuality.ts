import type { AirQualityData } from './types.js';

/** Minimal offline fallback telemetry for initial Delhi bootstrap. */
export const DEFAULT_AIR_QUALITY: AirQualityData = {
  location: {
    name: 'New Delhi',
    admin1: 'Delhi',
    country: 'India',
    countryCode: 'IN',
    latitude: 28.6139,
    longitude: 77.209,
    timezone: 'Asia/Kolkata',
  },
  fetchedAt: '2026-11-27T06:00:00.000Z',
  isLive: false,
  sourceNote: 'Sample winter smog telemetry (live Open-Meteo unreachable)',
  current: {
    usAqi: 292,
    europeanAqi: 138,
    pm25: 212,
    pm10: 318,
    no2: 68,
    o3: 32,
    temperatureC: 14,
    humidityPct: 76,
    windSpeedKmh: 4.5,
  },
  hourly: [
    { time: '2026-11-27T07:00', pm25: 238, usAqi: 318, temperatureC: 11, windSpeedKmh: 3.2 },
    { time: '2026-11-27T10:00', pm25: 195, usAqi: 265, temperatureC: 15, windSpeedKmh: 5.0 },
    { time: '2026-11-27T13:00', pm25: 148, usAqi: 205, temperatureC: 20, windSpeedKmh: 8.5 },
    { time: '2026-11-27T15:00', pm25: 154, usAqi: 212, temperatureC: 21, windSpeedKmh: 7.8 },
    { time: '2026-11-27T19:00', pm25: 224, usAqi: 302, temperatureC: 14, windSpeedKmh: 4.0 },
    { time: '2026-11-27T22:00', pm25: 245, usAqi: 326, temperatureC: 12, windSpeedKmh: 3.1 },
  ],
  bestOutdoorWindow: {
    startHour: '13:00',
    endHour: '16:00',
    avgPm25: 150,
    avgAqi: 208,
    note: 'Afternoon sunlight weakens the thermal inversion layer temporarily.',
  },
};
