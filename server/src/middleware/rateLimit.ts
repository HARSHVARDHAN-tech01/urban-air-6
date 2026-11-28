import rateLimit, { type Options, type RateLimitRequestHandler } from 'express-rate-limit';
import { getConfig, type ServerConfig } from '../config.js';

/** Express rate-limit store option type. */
export type RateLimitStoreOption = Options['store'];
/** Factory producing a backing rate-limit store per route group prefix. */
export type RateLimitStoreFactory = (prefix: string) => RateLimitStoreOption | undefined;

let externalStoreFactory: RateLimitStoreFactory | null = null;

/**
 * Registers an optional shared rate-limit store factory (e.g., Redis/Upstash in multi-instance
 * serverless environments). Pass `null` to reset to the default per-process in-memory store.
 */
export function setRateLimitStoreFactory(factory: RateLimitStoreFactory | null): void {
  externalStoreFactory = factory;
}

/** Options for constructing an individual Express rate limiter middleware. */
export interface CreateRateLimiterParams {
  readonly max: number;
  readonly windowMs?: number;
  readonly errorMessage: string;
  readonly code: string;
  readonly prefix: string;
  readonly store?: RateLimitStoreOption;
}

/** Tiered Express rate-limit middleware bundle constructed from server configuration. */
export interface RateLimiters {
  readonly apiRateLimiter: RateLimitRequestHandler;
  readonly aiRateLimiter: RateLimitRequestHandler;
  readonly healthRateLimiter: RateLimitRequestHandler;
}

/** Creates an express-rate-limit middleware keyed by resolved `req.ip`. */
export function createRateLimiter(params: CreateRateLimiterParams): RateLimitRequestHandler {
  const store = params.store ?? externalStoreFactory?.(params.prefix);
  return rateLimit({
    windowMs: params.windowMs ?? getConfig().rateLimitWindowMs,
    limit: params.max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    ...(store ? { store } : {}),
    message: {
      error: params.errorMessage,
      code: params.code,
    },
  });
}

/** Builds tiered API, AI, and health rate limiters without import-time instantiation side effects. */
export function createRateLimiters(
  appConfig: Pick<
    ServerConfig,
    'rateLimitWindowMs' | 'rateLimitApiMax' | 'rateLimitAiMax' | 'rateLimitHealthMax'
  > = getConfig(),
): RateLimiters {
  return {
    apiRateLimiter: createRateLimiter({
      prefix: 'api',
      windowMs: appConfig.rateLimitWindowMs,
      max: appConfig.rateLimitApiMax,
      errorMessage: 'Too many requests from this IP. Please pause briefly and try again.',
      code: 'RATE_LIMIT_EXCEEDED',
    }),
    aiRateLimiter: createRateLimiter({
      prefix: 'ai',
      windowMs: appConfig.rateLimitWindowMs,
      max: appConfig.rateLimitAiMax,
      errorMessage:
        'AI request limit reached for now. Please wait a few minutes before regenerating.',
      code: 'AI_RATE_LIMIT_EXCEEDED',
    }),
    healthRateLimiter: createRateLimiter({
      prefix: 'health',
      windowMs: appConfig.rateLimitWindowMs,
      max: appConfig.rateLimitHealthMax,
      errorMessage: 'Too many health probe requests. Please slow down.',
      code: 'HEALTH_RATE_LIMIT_EXCEEDED',
    }),
  };
}
