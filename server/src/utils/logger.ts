import { config } from '../config.js';

type LogLevel = 'info' | 'warn' | 'error';

function emit(
  level: LogLevel,
  event: string,
  meta: Record<string, string | number | boolean | null> = {},
): void {
  if (config.nodeEnv === 'test') return;
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    event,
    ...meta,
  };
  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info: (event: string, meta?: Record<string, string | number | boolean | null>) =>
    emit('info', event, meta),
  warn: (event: string, meta?: Record<string, string | number | boolean | null>) =>
    emit('warn', event, meta),
  error: (event: string, meta?: Record<string, string | number | boolean | null>) =>
    emit('error', event, meta),
};
