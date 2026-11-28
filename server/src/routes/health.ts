import crypto from 'node:crypto';
import { Router, type Request } from 'express';
import { getConfig, type ServerConfig } from '../config.js';
import { getGeminiStatus, verifyConfiguredModel } from '../services/planService.js';

function sha256Digest(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function isTokenAuthorized(supplied: string, expected: string): boolean {
  if (!supplied || !expected) return false;
  return crypto.timingSafeEqual(sha256Digest(supplied), sha256Digest(expected));
}

function extractSuppliedToken(req: Request): string {
  const headerToken = req.get('x-health-token')?.trim();
  if (headerToken) return headerToken;
  const authHeader = req.get('authorization')?.trim() ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader);
  return match?.[1]?.trim() ?? '';
}

/** Creates the `/health` and token-gated `/health/details` Express router from server config. */
export function createHealthRouter(
  appConfig: Pick<ServerConfig, 'geminiModel' | 'geminiApiKey' | 'healthToken'> = getConfig(),
): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json({
      status: 'ok',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  router.get('/details', async (req, res) => {
    if (!appConfig.healthToken) {
      res.status(404).json({ error: 'Health details endpoint is not enabled.', code: 'NOT_FOUND' });
      return;
    }

    const suppliedToken = extractSuppliedToken(req);
    if (!isTokenAuthorized(suppliedToken, appConfig.healthToken)) {
      res.status(401).json({ error: 'Unauthorized', code: 'UNAUTHORIZED' });
      return;
    }

    if (appConfig.geminiApiKey) {
      await verifyConfiguredModel(appConfig);
    }
    const aiStatus = getGeminiStatus(appConfig);

    res.json({
      status: 'ok',
      service: 'airwise-api',
      model: appConfig.geminiModel,
      geminiConfigured: Boolean(appConfig.geminiApiKey),
      lastModelCallStatus: aiStatus.lastModelCallStatus,
      lastModelCallAt: aiStatus.lastModelCallAt,
      modelVerified: aiStatus.modelVerified,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  return router;
}
