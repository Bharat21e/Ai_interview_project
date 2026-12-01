import { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';
import { log } from '../utils/logger';

export const notFound: RequestHandler = (req, _res, next) =>
  next(new AppError(404, `Route not found: ${req.method} ${req.path}`));

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: err.message, details: err.details });
  }
  if (err instanceof ZodError) {
    return res.status(400).json({ error: 'Validation failed', details: err.flatten().fieldErrors });
  }
  if (err?.code === 11000) return res.status(409).json({ error: 'Duplicate value' });
  if (err?.name === 'CastError') return res.status(400).json({ error: 'Invalid id' });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body' });
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'Request body too large' });

  log('error', 'Unhandled error', { path: req.path, message: err?.message });
  res.status(500).json({ error: env.NODE_ENV === 'production' ? 'Internal server error' : String(err?.message) });
};
