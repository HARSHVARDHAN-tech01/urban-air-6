import rateLimit from 'express-rate-limit';
import { config } from '../config.js';

export const apiRateLimiter = rateLimit({
  windowMs: config.rateLimitWindowMs,
  max: config.rateLimitApiMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: 'Too many requests from this IP. Please pause briefly and try again.',
    code: 'RATE_LIMIT_EXCEEDED',
  },
});

export const aiRateLimiter = rateLimit({
  windowMs: config.rateLimitWindowMs,
  max: config.rateLimitAiMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: 'AI request limit reached for now. Please wait a few minutes before regenerating.',
    code: 'AI_RATE_LIMIT_EXCEEDED',
  },
});

