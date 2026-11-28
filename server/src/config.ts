import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';
import { repoRoot } from './utils/paths.js';

const DEFAULT_MODEL = 'gemini-3.8-flash';
const SAFE_MODEL_NAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,99}$/;

/**
 * Treats runtime as production unless `NODE_ENV` is explicitly `'development'` or `'test'`.
 */
export function resolveIsProduction(nodeEnv: string | undefined): boolean {
  return nodeEnv !== 'development' && nodeEnv !== 'test';
}

function intEnvSchema(name: string, defaultValue: number, min: number, max?: number) {
  return z
    .string()
    .optional()
    .transform((raw, ctx) => {
      if (raw === undefined) return defaultValue;
      const trimmed = raw.trim();
      if (!/^\d+$/.test(trimmed)) {
        ctx.addIssue({ code: 'custom', message: `${name} must be an integer >= ${String(min)}` });
        return z.NEVER;
      }
      const parsed = Number(trimmed);
      if (parsed < min || (max !== undefined && parsed > max)) {
        const range = max !== undefined ? `${String(min)}-${String(max)}` : `>= ${String(min)}`;
        ctx.addIssue({ code: 'custom', message: `${name} must be an integer in range ${range}` });
        return z.NEVER;
      }
      return parsed;
    });
}

function modelEnvSchema() {
  return z
    .string()
    .optional()
    .transform((raw, ctx) => {
      if (raw === undefined) return DEFAULT_MODEL;
      const trimmed = raw.trim();
      if (!SAFE_MODEL_NAME_RE.test(trimmed)) {
        ctx.addIssue({
          code: 'custom',
          message: 'GEMINI_MODEL must be a non-empty model identifier with safe characters.',
        });
        return z.NEVER;
      }
      return trimmed;
    });
}

const ServerEnvSchema = z.object({
  NODE_ENV: z.string().optional(),
  PORT: intEnvSchema('PORT', 8080, 1, 65535),
  GEMINI_API_KEY: z
    .string()
    .optional()
    .transform((v) => v?.trim() ?? ''),
  GEMINI_MODEL: modelEnvSchema(),
  HEALTH_TOKEN: z
    .string()
    .optional()
    .transform((v) => v?.trim() ?? ''),
  CORS_ORIGIN: z.string().optional(),
  RATE_LIMIT_WINDOW_MS: intEnvSchema('RATE_LIMIT_WINDOW_MS', 15 * 60 * 1000, 1),
  RATE_LIMIT_API_MAX: intEnvSchema('RATE_LIMIT_API_MAX', 120, 1),
  RATE_LIMIT_AI_MAX: intEnvSchema('RATE_LIMIT_AI_MAX', 30, 1),
  RATE_LIMIT_HEALTH_MAX: intEnvSchema('RATE_LIMIT_HEALTH_MAX', 120, 1),
  VERCEL_URL: z.string().optional(),
  VERCEL_BRANCH_URL: z.string().optional(),
  VERCEL_PROJECT_PRODUCTION_URL: z.string().optional(),
});

/** Validated runtime configuration object for the Express server and serverless adapter. */
export interface ServerConfig {
  readonly port: number;
  readonly nodeEnv: string;
  readonly isProduction: boolean;
  readonly geminiApiKey: string;
  readonly geminiModel: string;
  readonly healthToken: string;
  readonly corsOrigins: readonly string[];
  readonly rateLimitWindowMs: number;
  readonly rateLimitApiMax: number;
  readonly rateLimitAiMax: number;
  readonly rateLimitHealthMax: number;
}

function resolveVercelOrigins(env: {
  VERCEL_URL?: string;
  VERCEL_BRANCH_URL?: string;
  VERCEL_PROJECT_PRODUCTION_URL?: string;
}): string[] {
  return [env.VERCEL_URL, env.VERCEL_BRANCH_URL, env.VERCEL_PROJECT_PRODUCTION_URL]
    .filter((v): v is string => Boolean(v?.trim()))
    .map((v) => `https://${v.trim()}`);
}

function resolveDefaultCorsOrigins(env: NodeJS.ProcessEnv, vercelHosts: string[]): string[] {
  const rawPort = env.PORT?.trim() ?? '';
  const portOrigins = /^\d+$/.test(rawPort)
    ? [`http://localhost:${rawPort}`, `http://127.0.0.1:${rawPort}`]
    : [];
  return Array.from(
    new Set([
      'http://localhost:5173',
      'http://localhost:8080',
      'http://127.0.0.1:8080',
      'http://localhost:4173',
      'http://127.0.0.1:4173',
      ...portOrigins,
      ...vercelHosts,
    ]),
  );
}

/**
 * Parses allowed CORS origins from env CSV + Vercel hostnames, failing closed on wildcards
 * whenever the active environment is treated as production.
 */
export function parseCorsOrigins(
  raw: string | undefined,
  envOrIsProd: string | boolean = true,
  env: NodeJS.ProcessEnv = process.env,
): string[] {
  const vercelHosts = resolveVercelOrigins(env);
  const isProd = typeof envOrIsProd === 'boolean' ? envOrIsProd : resolveIsProduction(envOrIsProd);

  if (!raw?.trim()) {
    return resolveDefaultCorsOrigins(env, vercelHosts);
  }
  const origins = raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (isProd && origins.some((origin) => origin.includes('*'))) {
    throw new Error('CORS_ORIGIN cannot contain wildcard (*) entries in production.');
  }

  return Array.from(new Set([...origins, ...vercelHosts]));
}

let envFilesLoaded = false;
let cachedConfig: ServerConfig | null = null;

function loadDotenvOnce(): void {
  if (envFilesLoaded || process.env.VERCEL) return;
  envFilesLoaded = true;
  dotenv.config({ path: path.join(repoRoot, '.env') });
  dotenv.config();
}

/**
 * Validates environment variables via Zod and constructs a fresh {@link ServerConfig}.
 */
export function createConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const parsed = ServerEnvSchema.safeParse(env);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `${i.path.join('.') || 'env'}: ${i.message}`);
    throw new Error(`Invalid server environment configuration: ${details.join('; ')}`);
  }

  const data = parsed.data;
  const prodMode = resolveIsProduction(data.NODE_ENV);
  const nodeEnv = data.NODE_ENV && !prodMode ? data.NODE_ENV : 'production';

  return {
    port: data.PORT,
    nodeEnv,
    isProduction: prodMode,
    geminiApiKey: data.GEMINI_API_KEY,
    geminiModel: data.GEMINI_MODEL,
    healthToken: data.HEALTH_TOKEN,
    corsOrigins: parseCorsOrigins(data.CORS_ORIGIN, prodMode, env),
    rateLimitWindowMs: data.RATE_LIMIT_WINDOW_MS,
    rateLimitApiMax: data.RATE_LIMIT_API_MAX,
    rateLimitAiMax: data.RATE_LIMIT_AI_MAX,
    rateLimitHealthMax: data.RATE_LIMIT_HEALTH_MAX,
  };
}

/** Lazily loads `.env` once (outside Vercel) and returns the cached server configuration singleton. */
export function getConfig(): ServerConfig {
  if (!cachedConfig) {
    loadDotenvOnce();
    cachedConfig = createConfig(process.env);
  }
  return cachedConfig;
}

/** Clears the lazily initialized configuration cache (intended for unit/integration tests). */
export function resetConfig(): void {
  cachedConfig = null;
  envFilesLoaded = false;
}

/** True unless `NODE_ENV` is explicitly set to `'development'` or `'test'`. */
export const isProduction: boolean = resolveIsProduction(process.env.NODE_ENV);
