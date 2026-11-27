import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load root .env if present (safe no-op in Cloud Run where env vars are injected)
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

const DEFAULT_MODEL = 'gemini-3.8-flash';

function parseCorsOrigins(raw: string | undefined): string[] {
  if (!raw || !raw.trim()) {
    return ['http://localhost:5173', 'http://localhost:8080'];
  }
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export const config = {
  port: Number(process.env.PORT) || 8080,
  nodeEnv: process.env.NODE_ENV || 'development',
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || '',
  geminiModel: process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL,
  corsOrigins: parseCorsOrigins(process.env.CORS_ORIGIN),
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  rateLimitApiMax: Number(process.env.RATE_LIMIT_API_MAX) || 120,
  rateLimitAiMax: Number(process.env.RATE_LIMIT_AI_MAX) || 30,
};

