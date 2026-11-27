import { createApp } from './app.js';
import { config } from './config.js';

const app = createApp();

app.listen(config.port, '0.0.0.0', () => {
  console.log(
    `[AirWise] Server listening on http://localhost:${config.port} (model=${config.geminiModel}, geminiConfigured=${Boolean(config.geminiApiKey)})`,
  );
});

