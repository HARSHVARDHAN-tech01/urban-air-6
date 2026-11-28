import { Router } from 'express';
import { ZodError, z } from 'zod';
import { HttpError } from '../middleware/errorHandler.js';
import {
  isUpstreamFailure,
  reverseGeocode,
  searchLocations,
} from '../services/airQualityService.js';

const SearchQuerySchema = z.object({
  q: z.string().trim().min(2, 'Search query must be at least 2 characters').max(100),
});

const ReverseQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
});

/** Creates the `/api/locations` router for geocoding autocomplete and reverse lookups. */
export function createLocationsRouter(): Router {
  const router = Router();

  router.get('/search', async (req, res, next) => {
    try {
      const { q } = SearchQuerySchema.parse(req.query);
      const results = await searchLocations(q);
      res.json({ results });
    } catch (err) {
      if (err instanceof ZodError || err instanceof HttpError) {
        next(err);
        return;
      }
      if (isUpstreamFailure(err)) {
        next(
          new HttpError(502, 'Unable to reach location geocoding service.', 'UPSTREAM_ERROR', {
            cause: err,
          }),
        );
        return;
      }
      next(err);
    }
  });

  router.get('/reverse', async (req, res, next) => {
    try {
      const { lat, lon } = ReverseQuerySchema.parse(req.query);
      const location = await reverseGeocode(lat, lon);
      res.json({ location });
    } catch (err) {
      if (err instanceof ZodError || err instanceof HttpError) {
        next(err);
        return;
      }
      if (isUpstreamFailure(err)) {
        next(
          new HttpError(502, 'Unable to reach location geocoding service.', 'UPSTREAM_ERROR', {
            cause: err,
          }),
        );
        return;
      }
      next(err);
    }
  });

  return router;
}
