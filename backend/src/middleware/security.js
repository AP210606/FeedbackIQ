import { COOKIE_NAME } from '../config/constants.js';
import { AppError } from '../utils/errors.js';
import { stripMongoOperators } from '../utils/security.js';

export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function sanitizeRequest(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = stripMongoOperators(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    const cleanQuery = stripMongoOperators(req.query);
    // Express 5/future safety: mutate keys in place or redefine cleanly
    try {
      req.query = cleanQuery;
    } catch {
      Object.keys(req.query).forEach((k) => delete req.query[k]);
      Object.assign(req.query, cleanQuery);
    }
  }
  if (req.params && typeof req.params === 'object') {
    req.params = stripMongoOperators(req.params);
  }
  next();
}

export function validateBody(schema) {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((issue) => ({
        field: issue.path.join('.') || 'body',
        message: issue.message,
      }));
      return next(new AppError('Validation failed', 400, errors));
    }
    req.validatedBody = parsed.data;
    next();
  };
}

export function validateQuery(schema) {
  return (req, _res, next) => {
    // Drop empty string query parameters so optional enums/numbers validate cleanly
    const raw = {};
    for (const [k, v] of Object.entries(req.query || {})) {
      if (v !== '' && v !== undefined && v !== null) {
        raw[k] = v;
      }
    }
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((issue) => ({
        field: issue.path.join('.') || 'query',
        message: issue.message,
      }));
      return next(new AppError('Invalid query parameters', 400, errors));
    }
    req.validatedQuery = parsed.data;
    next();
  };
}

/**
 * CSRF protection for cookie-authenticated state-changing requests.
 * Requests carrying Authorization: Bearer or lacking an auth cookie are exempt.
 */
export function csrfProtection(req, _res, next) {
  const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
  if (safeMethods.has(req.method)) {
    return next();
  }

  const hasBearer = req.headers.authorization?.startsWith('Bearer ');
  const hasCookie = Boolean(req.cookies?.[COOKIE_NAME]);
  if (hasBearer || !hasCookie) {
    return next();
  }

  const customHeader = req.get('X-Requested-With');
  if (customHeader && customHeader.toLowerCase() === 'feedbackiq') {
    return next();
  }

  const origin = req.get('Origin');
  const host = (req.get('X-Forwarded-Host') || req.get('Host') || '').split(',')[0].trim();

  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        return next();
      }
    } catch {
      // fall through to reject
    }
  }

  return next(new AppError('Invalid or missing CSRF verification header.', 403));
}
