import { createApp } from './app.js';
import { getConfig, type ServerConfig } from './config.js';
import { logger } from './utils/logger.js';

/** Starts the HTTP server listening on all interfaces for the configured port. */
export function startServer(appConfig: ServerConfig = getConfig()) {
  const app = createApp(appConfig);
  return app.listen(appConfig.port, '0.0.0.0', () => {
    logger.info('server_started', {
      port: appConfig.port,
      model: appConfig.geminiModel,
      geminiConfigured: Boolean(appConfig.geminiApiKey),
    });
  });
}

startServer();
