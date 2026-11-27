import rateLimit, { type Options } from 'express-rate-limit';
import { config } from '../config.js';

export type RateLimitStoreOption = Options['store'];
export type RateLimitStoreFactory = (prefix: string) => RateLimitStoreOption | undefined;

let externalStoreFactory: RateLimitStoreFactory | null = null;

/**
 * Registers an optional shared rate-limit store factory (e.g., Redis/Upstash in multi-instance
 * serverless environments). Pass `null` to reset to the default per-process in-memory store.
 */
export function setRateLimitStoreFactory(factory: RateLimitStoreFactory | null): void {
  externalStoreFactory = factory;
}

export interface CreateRateLimiterParams {
  max: number;
  windowMs?: number;
  errorMessage: string;
  code: string;
  prefix: string;
  store?: RateLimitStoreOption;
}

/** Creates an express-rate-limit middleware keyed by resolved `req.ip`. */
export function createRateLimiter(params: CreateRateLimiterParams) {
  const store = params.store ?? externalStoreFactory?.(params.prefix);
  return rateLimit({
    windowMs: params.windowMs ?? config.rateLimitWindowMs,
    max: params.max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    ...(store ? { store } : {}),
    message: {
      error: params.errorMessage,
      code: params.code,
    },
  });
}

export const apiRateLimiter = createRateLimiter({
  prefix: 'api',
  max: config.rateLimitApiMax,
  errorMessage: 'Too many requests from this IP. Please pause briefly and try again.',
  code: 'RATE_LIMIT_EXCEEDED',
});

export const aiRateLimiter = createRateLimiter({
  prefix: 'ai',
  max: config.rateLimitAiMax,
  errorMessage: 'AI request limit reached for now. Please wait a few minutes before regenerating.',
  code: 'AI_RATE_LIMIT_EXCEEDED',
});

export const healthRateLimiter = createRateLimiter({
  prefix: 'health',
  max: config.rateLimitHealthMax,
  errorMessage: 'Too many health probe requests. Please slow down.',
  code: 'HEALTH_RATE_LIMIT_EXCEEDED',
});
