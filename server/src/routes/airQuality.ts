import { Router } from 'express';
import { ZodError, z } from 'zod';
import { HttpError } from '../middleware/errorHandler.js';
import { fetchLiveAirQuality, isUpstreamFailure } from '../services/airQualityService.js';

export const airQualityRouter = Router();

const AirQualityQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
  name: z.string().max(160).optional(),
  admin1: z.string().max(160).optional(),
  country: z.string().max(120).optional(),
  timezone: z.string().max(100).optional(),
});

airQualityRouter.get('/', async (req, res, next) => {
  try {
    const { lat, lon, name, admin1, country, timezone } = AirQualityQuerySchema.parse(req.query);
    const data = await fetchLiveAirQuality(lat, lon, {
      name,
      admin1,
      country,
      timezone,
    });
    res.json(data);
  } catch (err) {
    if (err instanceof ZodError || err instanceof HttpError) {
      next(err);
      return;
    }
    if (isUpstreamFailure(err)) {
      next(
        new HttpError(
          502,
          'Open-Meteo live air quality service is temporarily unreachable.',
          'OPEN_METEO_UNAVAILABLE',
        ),
      );
      return;
    }
    next(err);
  }
});
