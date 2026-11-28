import { getConfig } from '../config.js';

type LogLevel = 'info' | 'warn' | 'error';

function isTestEnvironment(): boolean {
  try {
    return getConfig().nodeEnv === 'test';
  } catch {
    return false;
  }
}

function emit(
  level: LogLevel,
  event: string,
  meta: Record<string, string | number | boolean | null> = {},
): void {
  if (isTestEnvironment()) return;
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

/** Structured JSON server logger suppressing output during unit tests. */
export const logger = {
  info: (event: string, meta?: Record<string, string | number | boolean | null>) => {
    emit('info', event, meta);
  },
  warn: (event: string, meta?: Record<string, string | number | boolean | null>) => {
    emit('warn', event, meta);
  },
  error: (event: string, meta?: Record<string, string | number | boolean | null>) => {
    emit('error', event, meta);
  },
};
