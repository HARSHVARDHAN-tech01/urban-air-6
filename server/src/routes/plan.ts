import { Router, type RequestHandler } from 'express';
import { PlanRequestSchema } from '@airwise/shared/schemas';
import { getConfig, type ServerConfig } from '../config.js';
import { generatePersonalizedPlan } from '../services/planService.js';

/** Creates the `/api/plan` router bound to the provided AI rate limiter and config. */
export function createPlanRouter(
  aiRateLimiter: RequestHandler,
  appConfig: Pick<ServerConfig, 'geminiApiKey' | 'geminiModel'> = getConfig(),
): Router {
  const router = Router();

  router.post('/', aiRateLimiter, async (req, res, next) => {
    try {
      const { profile, airQuality } = PlanRequestSchema.parse(req.body);
      const plan = await generatePersonalizedPlan(airQuality, profile, appConfig);
      res.json(plan);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
