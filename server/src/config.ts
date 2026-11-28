import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const moduleDir =
  typeof import.meta.url === 'string' && import.meta.url.length > 0
    ? path.dirname(fileURLToPath(import.meta.url))
    : process.cwd();

// On Vercel, read GEMINI_API_KEY and runtime configuration strictly from environment variables.
if (!process.env.VERCEL) {
  dotenv.config({ path: path.resolve(moduleDir, '../../.env') });
  dotenv.config();
}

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
        ctx.addIssue({ code: 'custom', message: `${name} must be an integer >= ${min}` });
        return z.NEVER;
      }
      const parsed = Number(trimmed);
      if (parsed < min || (max !== undefined && parsed > max)) {
        const range = max !== undefined ? `${min}-${max}` : `>= ${min}`;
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
  port: number;
  nodeEnv: string;
  isProduction: boolean;
  geminiApiKey: string;
  geminiModel: string;
  healthToken: string;
  corsOrigins: string[];
  rateLimitWindowMs: number;
  rateLimitApiMax: number;
  rateLimitAiMax: number;
  rateLimitHealthMax: number;
}

function resolveVercelOrigins(env: {
  VERCEL_URL?: string;
  VERCEL_BRANCH_URL?: string;
  VERCEL_PROJECT_PRODUCTION_URL?: string;
}): string[] {
  return [env.VERCEL_URL, env.VERCEL_BRANCH_URL, env.VERCEL_PROJECT_PRODUCTION_URL]
    .filter((v): v is string => Boolean(v && v.trim()))
    .map((v) => `https://${v.trim()}`);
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

  if (!raw || !raw.trim()) {
    const defaults = [
      'http://localhost:5173',
      'http://localhost:8080',
      'http://localhost:4173',
      'http://127.0.0.1:4173',
    ];
    return Array.from(new Set([...defaults, ...vercelHosts]));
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

/**
 * Validates environment variables via Zod and constructs a complete {@link ServerConfig}.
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

export const config: ServerConfig = createConfig();
export const isProduction: boolean = config.isProduction;

/** Resolves the active health details token dynamically so runtime test overrides apply cleanly. */
export function getConfiguredHealthToken(): string {
  return process.env.HEALTH_TOKEN?.trim() ?? config.healthToken;
}
