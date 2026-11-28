import { z } from 'zod';

/** Zod validator for resolved urban geocoding and GPS location metadata. */
export const LocationResultSchema = z.object({
  id: z.number().optional(),
  name: z.string().min(1).max(160),
  admin1: z.string().max(160).optional(),
  country: z.string().min(1).max(120),
  countryCode: z.string().max(10).optional(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  timezone: z.string().max(100).optional(),
});
