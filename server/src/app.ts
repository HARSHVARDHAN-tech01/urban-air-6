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

const __dirname = path.dirname(fileURLToPath(import.meta.url));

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
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
        },
      },
    }),
  );

  app.use((req, res, next) => {
    const requestHost = req.get('host');
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (config.corsOrigins.includes('*') || config.corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        try {
          if (requestHost && new URL(origin).host === requestHost) {
            callback(null, true);
            return;
          }
        } catch {
          // Malformed Origin header falls through to 403
        }
        callback(new HttpError(403, `CORS blocked origin: ${origin}`, 'CORS_FORBIDDEN'));
      },
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type'],
    })(req, res, next);
  });

  app.use(express.json({ limit: '256kb' }));

  // Health probe outside rate limits for Cloud Run readiness checks
  app.use('/health', healthRouter);

  // Apply general API rate limiter to all /api endpoints
  app.use('/api', apiRateLimiter);
  app.use('/api/locations', locationsRouter);
  app.use('/api/air-quality', airQualityRouter);
  app.use('/api/plan', planRouter);
  app.use('/api/chat', chatRouter);

  // Serve built client static assets in production / single-container deployments
  const clientDistDir = path.resolve(__dirname, '../../client/dist');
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
