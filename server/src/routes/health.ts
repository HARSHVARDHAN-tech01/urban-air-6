import crypto from 'node:crypto';
import { Router, type Request } from 'express';
import { config, getConfiguredHealthToken } from '../config.js';
import { getGeminiStatus, verifyConfiguredModel } from '../services/planService.js';

export const healthRouter = Router();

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
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() ?? '';
}

healthRouter.get('/', (_req, res) => {
  res.json({
    status: 'ok',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

healthRouter.get('/details', async (req, res) => {
  const expectedToken = getConfiguredHealthToken();
  if (!expectedToken) {
    res.status(404).json({ error: 'Health details endpoint is not enabled.', code: 'NOT_FOUND' });
    return;
  }

  const suppliedToken = extractSuppliedToken(req);
  if (!isTokenAuthorized(suppliedToken, expectedToken)) {
    res.status(401).json({ error: 'Unauthorized', code: 'UNAUTHORIZED' });
    return;
  }

  if (config.geminiApiKey) {
    await verifyConfiguredModel();
  }
  const aiStatus = getGeminiStatus();

  res.json({
    status: 'ok',
    service: 'airwise-api',
    model: config.geminiModel,
    geminiConfigured: Boolean(config.geminiApiKey),
    lastModelCallStatus: aiStatus.lastModelCallStatus,
    lastModelCallAt: aiStatus.lastModelCallAt,
    modelVerified: aiStatus.modelVerified,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});
