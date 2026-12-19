import crypto from 'node:crypto';
import { ALLOWED_STATUS_TRANSITIONS } from '../config/constants.js';

export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

export function sanitizeCsvCell(value) {
  if (value === null || value === undefined) {
    return '""';
  }
  let text = String(value).replace(/\r\n/g, ' ').replace(/[\r\n]/g, ' ');
  // Prevent spreadsheet formula injection (=, +, -, @, tab, CR)
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

export function computeRequestHash({ customer_name, email, title, description, rating }) {
  const canonical = JSON.stringify({
    customer_name: String(customer_name || '').trim(),
    email: normalizeEmail(email),
    title: String(title || '').trim(),
    description: String(description || '').trim(),
    rating: Number(rating),
  });
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

export function generateReferenceId() {
  const now = new Date();
  const yy = String(now.getUTCFullYear()).slice(-2);
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const token = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `FIQ-${yy}${mm}-${token}`;
}

export function stripMongoOperators(input) {
  if (Array.isArray(input)) {
    return input.map(stripMongoOperators);
  }
  if (input && typeof input === 'object' && !(input instanceof Date)) {
    const clean = {};
    for (const [key, val] of Object.entries(input)) {
      if (key.startsWith('$') || key.includes('.') || key === '__proto__' || key === 'constructor' || key === 'prototype') {
        continue;
      }
      clean[key] = stripMongoOperators(val);
    }
    return clean;
  }
  return input;
}

export function validateStatusTransition(currentStatus, nextStatus) {
  if (currentStatus === nextStatus) {
    return true;
  }
  const allowed = ALLOWED_STATUS_TRANSITIONS[currentStatus] || [];
  return allowed.includes(nextStatus);
}

export function sanitizeErrorMessage(err) {
  if (!err) return 'Classification service error';
  const raw = String(err.message || err);
  // Strip anything resembling API keys or bearer tokens
  return raw
    .replace(/AIza[0-9A-Za-z\-_]{10,}/g, '[REDACTED]')
    .replace(/Bearer\s+[A-Za-z0-9\-_.]+/gi, 'Bearer [REDACTED]')
    .slice(0, 300);
}
