import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { config } from '../config.js';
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

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (res.headersSent) {
    _next(err);
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Invalid request input.',
      code: 'VALIDATION_ERROR',
      details: err.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
    return;
  }

  if (err instanceof HttpError) {
    res.status(err.status).json({
      error: err.message,
      code: err.code,
      ...(err.details ? { details: err.details } : {}),
    });
    return;
  }

  if (typeof err === 'object' && err !== null && 'status' in err) {
    const status = (err as { status?: unknown }).status;
    if (status === 413) {
      res.status(413).json({
        error: 'Request payload exceeds the 256 KB limit.',
        code: 'PAYLOAD_TOO_LARGE',
      });
      return;
    }
    if (status === 400) {
      res.status(400).json({
        error: 'Malformed JSON request body.',
        code: 'MALFORMED_JSON',
      });
      return;
    }
  }

  const message = err instanceof Error ? err.message : 'Unexpected server error';
  logger.error('unhandled_error', { status: 500, code: 'INTERNAL_ERROR' });
  res.status(500).json({
    error: config.nodeEnv === 'production' ? 'Internal server error' : message,
    code: 'INTERNAL_ERROR',
  });
}
