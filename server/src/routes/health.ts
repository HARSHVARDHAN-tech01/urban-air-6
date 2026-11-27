import { Router } from 'express';
import { config } from '../config.js';
import { getGeminiStatus, verifyConfiguredModel } from '../services/planService.js';

export const healthRouter = Router();

healthRouter.get('/', async (_req, res) => {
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
