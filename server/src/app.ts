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

function buildHelmetMiddleware() {
  return helmet({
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
  });
}

function buildCorsMiddleware() {
  return cors({
    origin(origin, callback) {
      if (!origin || config.corsOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new HttpError(403, 'CORS blocked untrusted origin.', 'CORS_FORBIDDEN'));
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type'],
  });
}

function mountApiRoutes(app: express.Express): void {
  // Health probe outside general API limiter for readiness checks
  app.use('/health', healthRouter);

  app.use('/api', apiRateLimiter);
  app.use('/api/locations', locationsRouter);
  app.use('/api/air-quality', airQualityRouter);
  app.use('/api/plan', planRouter);
  app.use('/api/chat', chatRouter);
  app.use('/api', (_req, _res, next) => {
    next(new HttpError(404, 'API endpoint not found.', 'NOT_FOUND'));
  });
}

function mountStaticClient(app: express.Express): void {
  const clientDistDir = path.resolve(moduleDir, '../../client/dist');
  const indexHtmlPath = path.join(clientDistDir, 'index.html');
  if (!fs.existsSync(indexHtmlPath)) return;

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

/** Creates and configures the Express application with security headers, API routes, and static hosting. */
export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  // Required behind Cloud Run / Vercel proxies for accurate IP rate limiting
  app.set('trust proxy', 1);

  app.use(compression());
  app.use(buildHelmetMiddleware());
  app.use((_req, res, next) => {
    res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(), microphone=()');
    next();
  });
  app.use(buildCorsMiddleware());
  app.use(express.json({ limit: '256kb' }));

  mountApiRoutes(app);
  mountStaticClient(app);
  app.use(errorHandler);

  return app;
}
