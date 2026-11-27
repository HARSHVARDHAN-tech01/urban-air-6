import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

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

export function parseCorsOrigins(
  raw: string | undefined,
  nodeEnv = process.env.NODE_ENV || 'development',
): string[] {
  const vercelHosts = [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]
    .filter((v): v is string => Boolean(v && v.trim()))
    .map((v) => `https://${v.trim()}`);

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

  if (nodeEnv === 'production' && origins.some((origin) => origin.includes('*'))) {
    throw new Error('CORS_ORIGIN cannot contain wildcard (*) entries when NODE_ENV=production.');
  }

  return Array.from(new Set([...origins, ...vercelHosts]));
}

const resolvedNodeEnv = process.env.NODE_ENV || 'development';

export const config = {
  port: Number(process.env.PORT) || 8080,
  nodeEnv: resolvedNodeEnv,
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || '',
  geminiModel: process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL,
  healthToken: process.env.HEALTH_TOKEN?.trim() || '',
  corsOrigins: parseCorsOrigins(process.env.CORS_ORIGIN, resolvedNodeEnv),
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  rateLimitApiMax: Number(process.env.RATE_LIMIT_API_MAX) || 120,
  rateLimitAiMax: Number(process.env.RATE_LIMIT_AI_MAX) || 30,
  rateLimitHealthMax: Number(process.env.RATE_LIMIT_HEALTH_MAX) || 120,
};

/** Resolves the active health details token dynamically so runtime test overrides apply cleanly. */
export function getConfiguredHealthToken(): string {
  return process.env.HEALTH_TOKEN?.trim() ?? config.healthToken;
}
