import { createApp } from './app.js';
import { config } from './config.js';
import { logger } from './utils/logger.js';

const app = createApp();

app.listen(config.port, '0.0.0.0', () => {
  logger.info('server_started', {
    port: config.port,
    model: config.geminiModel,
    geminiConfigured: Boolean(config.geminiApiKey),
  });
});
