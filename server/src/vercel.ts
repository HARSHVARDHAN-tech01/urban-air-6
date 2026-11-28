import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Express } from 'express';
import { createApp } from './app.js';

let cachedApp: Express | null = null;

/** Returns the lazily instantiated Express application so module import has no side effects. */
export function getVercelApp(): Express {
  cachedApp ??= createApp();
  return cachedApp;
}

export { createApp };

/** Vercel Node serverless handler delegating requests to the lazily constructed Express app. */
export default function handler(req: IncomingMessage, res: ServerResponse): void {
  getVercelApp()(req, res);
}
