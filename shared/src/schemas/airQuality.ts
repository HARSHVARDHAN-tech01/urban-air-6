import { z } from 'zod';
import { LocationResultSchema } from './location.js';

/** Zod validator for normalized air quality and meteorological payloads. */
export const AirQualityDataSchema = z.object({
  location: LocationResultSchema,
  fetchedAt: z.string().min(1),
  isLive: z.boolean(),
  isSimulated: z.boolean().optional(),
  simulationKind: z.enum(['severe_smog', 'clear_day']).optional(),
  sourceNote: z.string().min(1).max(300),
  current: z.object({
    usAqi: z.number().min(0).max(1000).nullable(),
    europeanAqi: z.number().min(0).max(1000).nullable(),
    pm25: z.number().min(0).max(2000).nullable(),
    pm10: z.number().min(0).max(3000).nullable(),
    no2: z.number().min(0).max(2000).nullable(),
    o3: z.number().min(0).max(2000).nullable(),
    temperatureC: z.number().min(-60).max(65).nullable(),
    humidityPct: z.number().min(0).max(100).nullable(),
    windSpeedKmh: z.number().min(0).max(300).nullable(),
  }),
  hourly: z
    .array(
      z.object({
        time: z.string(),
        pm25: z.number().nullable(),
        usAqi: z.number().nullable(),
        temperatureC: z.number().nullable().optional(),
        windSpeedKmh: z.number().nullable().optional(),
      }),
    )
    .max(48)
    .default([]),
  bestOutdoorWindow: z
    .object({
      startHour: z.string(),
      endHour: z.string(),
      avgPm25: z.number().nullable(),
      avgAqi: z.number().nullable(),
      note: z.string(),
    })
    .nullable(),
});
