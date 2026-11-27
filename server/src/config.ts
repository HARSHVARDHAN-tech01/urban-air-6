import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load root .env if present (safe no-op in Cloud Run where env vars are injected)
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

const DEFAULT_MODEL = 'gemini-3.8-flash';

export function parseCorsOrigins(
  raw: string | undefined,
  nodeEnv = process.env.NODE_ENV || 'development',
): string[] {
  const vercelOrigin = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL.trim()}` : null;
  if (!raw || !raw.trim()) {
    const defaults = [
      'http://localhost:5173',
      'http://localhost:8080',
      'http://localhost:4173',
      'http://127.0.0.1:4173',
    ];
    return vercelOrigin ? [...defaults, vercelOrigin] : defaults;
  }
  const origins = raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (nodeEnv === 'production' && origins.some((origin) => origin.includes('*'))) {
    throw new Error('CORS_ORIGIN cannot contain wildcard (*) entries when NODE_ENV=production.');
  }

  return vercelOrigin && !origins.includes(vercelOrigin) ? [...origins, vercelOrigin] : origins;
}

const resolvedNodeEnv = process.env.NODE_ENV || 'development';

export const config = {
  port: Number(process.env.PORT) || 8080,
  nodeEnv: resolvedNodeEnv,
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || '',
  geminiModel: process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL,
  corsOrigins: parseCorsOrigins(process.env.CORS_ORIGIN, resolvedNodeEnv),
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  rateLimitApiMax: Number(process.env.RATE_LIMIT_API_MAX) || 120,
  rateLimitAiMax: Number(process.env.RATE_LIMIT_AI_MAX) || 30,
};
