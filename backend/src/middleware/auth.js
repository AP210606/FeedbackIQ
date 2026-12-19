import jwt from 'jsonwebtoken';
import { COOKIE_NAME } from '../config/constants.js';
import { getEnvConfig } from '../config/env.js';
import { Administrator } from '../models/Administrator.js';
import { AppError } from '../utils/errors.js';

export function signAuthToken(admin) {
  const config = getEnvConfig();
  return jwt.sign(
    {
      sub: admin._id.toString(),
      email: admin.email,
      role: admin.role,
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

function isSecureRequest(req) {
  const proto = (req.get('X-Forwarded-Proto') || req.protocol || 'http').split(',')[0].trim();
  return proto === 'https' || process.env.FORCE_SECURE_COOKIE === 'true';
}

export function setAuthCookie(req, res, token) {
  const secure = isSecureRequest(req);
  const maxAgeMs = 24 * 60 * 60 * 1000;
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    `Max-Age=${Math.floor(maxAgeMs / 1000)}`,
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    parts.push('Secure', 'Partitioned');
  }
  res.append('Set-Cookie', parts.join('; '));
}

export function clearAuthCookie(req, res) {
  const secure = isSecureRequest(req);
  const parts = [
    `${COOKIE_NAME}=`,
    'HttpOnly',
    'Path=/',
    'Max-Age=0',
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    parts.push('Secure', 'Partitioned');
  }
  res.append('Set-Cookie', parts.join('; '));
}

function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  if (req.cookies && req.cookies[COOKIE_NAME]) {
    return req.cookies[COOKIE_NAME];
  }
  return null;
}

export async function requireAuth(req, _res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      return next(new AppError('Authentication required. Please log in.', 401));
    }

    const config = getEnvConfig();
    let decoded;
    try {
      decoded = jwt.verify(token, config.jwtSecret);
    } catch {
      return next(new AppError('Session expired or invalid. Please log in again.', 401));
    }

    const admin = await Administrator.findById(decoded.sub);
    if (!admin || !admin.is_active) {
      return next(new AppError('Administrator account not found or inactive.', 401));
    }

    req.user = admin;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to perform this action.', 403));
    }
    next();
  };
}
