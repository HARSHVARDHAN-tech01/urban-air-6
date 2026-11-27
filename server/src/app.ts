import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { HttpError, errorHandler } from './middleware/errorHandler.js';
import { apiRateLimiter } from './middleware/rateLimit.js';
import { airQualityRouter } from './routes/airQuality.js';
import { chatRouter } from './routes/chat.js';
import { healthRouter } from './routes/health.js';
import { locationsRouter } from './routes/locations.js';
import { planRouter } from './routes/plan.js';

const moduleDir =
  typeof import.meta.url === 'string' && import.meta.url.length > 0
    ? path.dirname(fileURLToPath(import.meta.url))
    : process.cwd();

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  // Required behind Cloud Run / reverse proxies for accurate IP rate limiting
  app.set('trust proxy', 1);

  app.use(compression());

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'"],
          styleSrcAttr: ["'none'"],
          fontSrc: ["'self'", 'data:'],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: ["'none'"],
          upgradeInsecureRequests: null,
        },
      },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
  );

  app.use((_req, res, next) => {
    res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(), microphone=()');
    next();
  });

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (config.corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new HttpError(403, 'CORS blocked untrusted origin.', 'CORS_FORBIDDEN'));
      },
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type'],
    }),
  );

  app.use(express.json({ limit: '256kb' }));

  // Health probe outside rate limits for Cloud Run readiness checks
  app.use('/health', healthRouter);

  // Apply general API rate limiter to all /api endpoints
  app.use('/api', apiRateLimiter);
  app.use('/api/locations', locationsRouter);
  app.use('/api/air-quality', airQualityRouter);
  app.use('/api/plan', planRouter);
  app.use('/api/chat', chatRouter);
  app.use('/api', (_req, _res, next) => {
    next(new HttpError(404, 'API endpoint not found.', 'NOT_FOUND'));
  });

  // Serve built client static assets in production / single-container deployments
  const clientDistDir = path.resolve(moduleDir, '../../client/dist');
  const indexHtmlPath = path.join(clientDistDir, 'index.html');
  if (fs.existsSync(indexHtmlPath)) {
    app.use(
      express.static(clientDistDir, {
        maxAge: '7d',
        setHeaders(res, filePath) {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      }),
    );
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path === '/health') {
        next();
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtmlPath);
    });
  }

  app.use(errorHandler);

  return app;
}
