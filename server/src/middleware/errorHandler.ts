import type { ErrorRequestHandler, NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { getConfig, type ServerConfig } from '../config.js';
import { logger } from '../utils/logger.js';

/** Optional metadata and error-chain `cause` accepted by {@link HttpError}. */
export interface HttpErrorOptions {
  readonly details?: unknown;
  readonly cause?: unknown;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function resolveHttpErrorOptions(input: unknown): HttpErrorOptions {
  if (!isPlainRecord(input)) {
    return { details: input };
  }
  if ('cause' in input || 'details' in input) {
    return {
      details: 'details' in input ? input.details : undefined,
      cause: 'cause' in input ? input.cause : undefined,
    };
  }
  return { details: input };
}

/** Structured HTTP error with immutable metadata and standard `Error.cause` support. */
export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, message: string, code = 'HTTP_ERROR', options?: unknown) {
    const resolved = resolveHttpErrorOptions(options);
    super(message, resolved.cause !== undefined ? { cause: resolved.cause } : undefined);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.details = resolved.details;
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
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    };
  }
  const numericStatus = readNumericStatus(err);
  return numericStatus !== null ? (BODY_PARSER_ERROR_MAP[numericStatus] ?? null) : null;
}

/** Creates an Express error handler using the provided runtime config's `isProduction` setting. */
export function createErrorHandler(
  appConfig: Pick<ServerConfig, 'isProduction'> = getConfig(),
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

/** Central Express error handler delegating lazily to the active server config. */
export const errorHandler: ErrorRequestHandler = (
  err: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  createErrorHandler(getConfig())(err, req, res, next);
};
