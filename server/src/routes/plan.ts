import { Router } from 'express';
import { PlanRequestSchema } from '@airwise/shared/schemas';
import { aiRateLimiter } from '../middleware/rateLimit.js';
import { generatePersonalizedPlan } from '../services/planService.js';

export const planRouter = Router();

planRouter.post('/', aiRateLimiter, async (req, res, next) => {
  try {
    const { profile, airQuality } = PlanRequestSchema.parse(req.body);
    const plan = await generatePersonalizedPlan(airQuality, profile);
    res.json(plan);
  } catch (err) {
    next(err);
  }
});
