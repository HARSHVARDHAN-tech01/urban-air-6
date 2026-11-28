import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { config, type ServerConfig } from './config.js';
import { HttpError, createErrorHandler } from './middleware/errorHandler.js';
import { apiRateLimiter, healthRateLimiter } from './middleware/rateLimit.js';
import { airQualityRouter } from './routes/airQuality.js';
import { chatRouter } from './routes/chat.js';
import { healthRouter } from './routes/health.js';
import { locationsRouter } from './routes/locations.js';
import { planRouter } from './routes/plan.js';

const moduleDir =
  typeof import.meta.url === 'string' && import.meta.url.length > 0
    ? path.dirname(fileURLToPath(import.meta.url))
    : process.cwd();

function buildHelmetMiddleware(isProd: boolean) {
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
        upgradeInsecureRequests: isProd ? [] : null,
      },
    },
    frameguard: { action: 'deny' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  });
}

function buildCorsMiddleware(allowedOrigins: string[]) {
  return cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new HttpError(403, 'CORS blocked untrusted origin.', 'CORS_FORBIDDEN'));
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-Health-Token'],
  });
}

function setNoStoreHeaders(
  _req: express.Request,
  res: express.Response,
  next: express.NextFunction,
): void {
  res.setHeader('Cache-Control', 'no-store');
  next();
}

function mountApiRoutes(app: express.Express): void {
  app.use('/health', setNoStoreHeaders, healthRateLimiter, healthRouter);

  app.use('/api', setNoStoreHeaders, apiRateLimiter);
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
    if (req.path.startsWith('/api') || req.path.startsWith('/health')) {
      next();
      return;
    }
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(indexHtmlPath);
  });
}

/** Creates and configures the Express application with security headers, API routes, and static hosting. */
export function createApp(appConfig: ServerConfig = config) {
  const app = express();

  app.disable('x-powered-by');
  // Required behind Cloud Run / Vercel proxies for accurate IP rate limiting
  app.set('trust proxy', 1);

  app.use(compression());
  app.use(buildHelmetMiddleware(appConfig.isProduction));
  app.use((_req, res, next) => {
    res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(), microphone=()');
    next();
  });
  app.use(buildCorsMiddleware(appConfig.corsOrigins));
  app.use(express.json({ limit: '256kb' }));

  mountApiRoutes(app);
  mountStaticClient(app);
  app.use(createErrorHandler(appConfig));

  return app;
}
