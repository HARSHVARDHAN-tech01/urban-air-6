import type { ErrorRequestHandler, NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { config, type ServerConfig } from '../config.js';
import { logger } from '../utils/logger.js';

export class HttpError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, message: string, code = 'HTTP_ERROR', details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface ErrorResponsePayload {
  status: number;
  body: Record<string, unknown>;
}

function readNumericStatus(err: unknown): number | null {
  if (typeof err !== 'object' || err === null || !('status' in err)) return null;
  return typeof err.status === 'number' ? err.status : null;
}

const BODY_PARSER_ERROR_MAP: Record<number, ErrorResponsePayload> = {
  413: {
    status: 413,
    body: {
      error: 'Request payload exceeds the 256 KB limit.',
      code: 'PAYLOAD_TOO_LARGE',
    },
  },
  400: {
    status: 400,
    body: {
      error: 'Malformed JSON request body.',
      code: 'MALFORMED_JSON',
    },
  },
};

function resolveKnownError(err: unknown): ErrorResponsePayload | null {
  if (err instanceof ZodError) {
    return {
      status: 400,
      body: {
        error: 'Invalid request input.',
        code: 'VALIDATION_ERROR',
        details: err.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      },
    };
  }
  if (err instanceof HttpError) {
    return {
      status: err.status,
      body: {
        error: err.message,
        code: err.code,
        ...(err.details ? { details: err.details } : {}),
      },
    };
  }
  const numericStatus = readNumericStatus(err);
  return numericStatus !== null ? (BODY_PARSER_ERROR_MAP[numericStatus] ?? null) : null;
}

/** Creates an Express error handler using the provided runtime config's `isProduction` setting. */
export function createErrorHandler(
  appConfig: Pick<ServerConfig, 'isProduction'> = config,
): ErrorRequestHandler {
  return (err: unknown, _req: Request, res: Response, next: NextFunction): void => {
    if (res.headersSent) {
      next(err);
      return;
    }

    const resolved = resolveKnownError(err);
    if (resolved) {
      res.status(resolved.status).json(resolved.body);
      return;
    }

    const message = err instanceof Error ? err.message : 'Unexpected server error';
    logger.error('unhandled_error', { status: 500, code: 'INTERNAL_ERROR' });
    res.status(500).json({
      error: appConfig.isProduction ? 'Internal server error' : message,
      code: 'INTERNAL_ERROR',
    });
  };
}

/** Central Express error handler returning structured JSON without stack trace leaks. */
export const errorHandler = createErrorHandler();
