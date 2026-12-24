import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { logger } from '../config/logger.js';

export class AppError extends Error {
  statusCode: number;
  code: string;
  details?: unknown;

  constructor(statusCode: number, message: string, code = 'APP_ERROR', details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      logger.error(err.message, { code: err.code, path: req.path });
    }
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      ...(err.details !== undefined ? { details: err.details } : {}),
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation failed',
      code: 'VALIDATION_ERROR',
      details: err.errors.map((e) => ({
        path: e.path.join('.'),
        message: e.message,
      })),
    });
    return;
  }

  const prismaErr = err as { code?: string; meta?: unknown; message?: string };
  if (prismaErr?.code === 'P2002') {
    res.status(409).json({
      error: 'A conflicting record already exists',
      code: 'UNIQUE_CONSTRAINT_VIOLATION',
    });
    return;
  }
  if (prismaErr?.code === 'P2025') {
    res.status(404).json({
      error: 'Requested resource was not found',
      code: 'NOT_FOUND',
    });
    return;
  }

  logger.error('Unhandled server error', {
    path: req.path,
    method: req.method,
    error: err instanceof Error ? err.message : String(err),
  });

  res.status(500).json({
    error: 'Internal server error',
    code: 'INTERNAL_SERVER_ERROR',
  });
}
