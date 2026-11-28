import type { AirQualityData } from './types.js';

/** Demo telemetry override mode allowing rapid preview of severe smog or clear-sky conditions. */
export type SimulationMode = 'live' | 'severe_smog' | 'clear_day';

const SIMULATION_PRESETS: Record<
  Exclude<SimulationMode, 'live'>,
  Pick<
    AirQualityData,
    | 'isLive'
    | 'isSimulated'
    | 'simulationKind'
    | 'sourceNote'
    | 'current'
    | 'hourly'
    | 'bestOutdoorWindow'
  >
> = {
  severe_smog: {
    isLive: false,
    isSimulated: true,
    simulationKind: 'severe_smog',
    sourceNote: 'SIMULATED DATA: Severe winter smog spike (demo scenario)',
    current: {
      usAqi: 365,
      europeanAqi: 185,
      pm25: 268,
      pm10: 410,
      no2: 92,
      o3: 24,
      temperatureC: 9.5,
      humidityPct: 84,
      windSpeedKmh: 2.6,
    },
    hourly: [
      { time: '2026-11-27T06:00', pm25: 295, usAqi: 382, temperatureC: 7.5, windSpeedKmh: 2.1 },
      { time: '2026-11-27T09:00', pm25: 268, usAqi: 365, temperatureC: 9.5, windSpeedKmh: 2.6 },
      { time: '2026-11-27T13:00', pm25: 198, usAqi: 274, temperatureC: 16.0, windSpeedKmh: 6.2 },
      { time: '2026-11-27T15:00', pm25: 205, usAqi: 281, temperatureC: 16.5, windSpeedKmh: 5.8 },
      { time: '2026-11-27T19:00', pm25: 288, usAqi: 376, temperatureC: 10.5, windSpeedKmh: 2.4 },
      { time: '2026-11-27T22:00', pm25: 312, usAqi: 394, temperatureC: 8.5, windSpeedKmh: 2.0 },
    ],
    bestOutdoorWindow: {
      startHour: '13:00',
      endHour: '15:00',
      avgPm25: 202,
      avgAqi: 278,
      note: 'Simulated spike: even midday remains Very Unhealthy; keep outdoor exposure minimal with fitted N95.',
    },
  },
  clear_day: {
    isLive: false,
    isSimulated: true,
    simulationKind: 'clear_day',
    sourceNote: 'SIMULATED DATA: Clear breezy day (demo scenario)',
    current: {
      usAqi: 36,
      europeanAqi: 18,
      pm25: 7.8,
      pm10: 19,
      no2: 14,
      o3: 42,
      temperatureC: 21.5,
      humidityPct: 44,
      windSpeedKmh: 16.4,
    },
    hourly: [
      { time: '2026-11-27T06:00', pm25: 11, usAqi: 46, temperatureC: 16, windSpeedKmh: 12.0 },
      { time: '2026-11-27T09:00', pm25: 8.5, usAqi: 39, temperatureC: 19, windSpeedKmh: 14.8 },
      { time: '2026-11-27T13:00', pm25: 6.2, usAqi: 31, temperatureC: 23, windSpeedKmh: 17.5 },
      { time: '2026-11-27T15:00', pm25: 6.5, usAqi: 32, temperatureC: 23.5, windSpeedKmh: 16.8 },
      { time: '2026-11-27T19:00', pm25: 9.8, usAqi: 43, temperatureC: 18.5, windSpeedKmh: 13.0 },
      { time: '2026-11-27T22:00', pm25: 10.5, usAqi: 45, temperatureC: 16.5, windSpeedKmh: 11.5 },
    ],
    bestOutdoorWindow: {
      startHour: '13:00',
      endHour: '15:00',
      avgPm25: 6,
      avgAqi: 32,
      note: 'Simulated clear day: breezy mixing keeps air clean for outdoor exercise and open-window ventilation.',
    },
  },
};

/**
 * Produces a clearly labeled simulated AirQualityData snapshot for judge/demo evaluation.
 */
export function applySimulationMode(base: AirQualityData, mode: SimulationMode): AirQualityData {
  if (mode === 'live') return base;
  return {
    ...base,
    fetchedAt: new Date().toISOString(),
    ...SIMULATION_PRESETS[mode],
  };
}
