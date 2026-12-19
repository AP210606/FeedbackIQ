import { rateLimit } from 'express-rate-limit';

const isTest = process.env.NODE_ENV === 'test';

function createLimiter({ windowMs, max, message }) {
  return rateLimit({
    windowMs,
    max: isTest ? 10000 : max,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        message,
        errors: [],
      });
    },
  });
}

export const generalApiLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 300,
  message: 'Too many requests. Please slow down and try again shortly.',
});

export const submitFeedbackLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: 'Submission limit reached. Please wait a few minutes before submitting again.',
});

export const trackFeedbackLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 40,
  message: 'Too many tracking attempts. Please wait a few minutes and try again.',
});

export const authLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Too many authentication attempts. Please try again in 15 minutes.',
});
