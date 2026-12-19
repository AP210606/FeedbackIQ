import mongoose from 'mongoose';
import { logger } from '../utils/logger.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `API route not found: ${req.method} ${req.originalUrl}`,
    errors: [],
  });
}

export function errorHandler(err, _req, res, _next) {
  const isProd = process.env.NODE_ENV === 'production';

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      message: 'Malformed JSON request body.',
      errors: [],
    });
  }

  if (err?.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      message: 'Request payload exceeds the maximum allowed size.',
      errors: [],
    });
  }

  if (err instanceof mongoose.Error.CastError && err.kind === 'ObjectId') {
    return res.status(400).json({
      success: false,
      message: 'Invalid feedback identifier format.',
      errors: [{ field: err.path || 'id', message: 'Expected a valid MongoDB ObjectId' }],
    });
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const errors = Object.values(err.errors || {}).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors,
    });
  }

  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'record';
    return res.status(409).json({
      success: false,
      message: `A record with that ${field.replace(/_/g, ' ')} already exists.`,
      errors: [{ field, message: 'Must be unique' }],
    });
  }

  const statusCode = err?.statusCode || 500;
  const message = statusCode >= 500 && isProd ? 'An unexpected server error occurred.' : err?.message || 'Internal server error';

  if (statusCode >= 500) {
    logger.error(err?.message || 'Unhandled server error');
  }

  const payload = {
    success: false,
    message,
    errors: Array.isArray(err?.errors) ? err.errors : [],
  };

  if (!isProd && statusCode >= 500 && err?.stack) {
    payload.debug = undefined;
  }

  return res.status(statusCode).json(payload);
}
