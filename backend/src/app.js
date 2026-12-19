import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { getDatabaseStatus, pingDatabase } from './config/database.js';
import { getEnvConfig } from './config/env.js';
import { openApiSpec } from './docs/openapi.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { generalApiLimiter } from './middleware/rateLimit.js';
import { csrfProtection, sanitizeRequest } from './middleware/security.js';
import analyticsRoutes from './routes/analytics.routes.js';
import authRoutes from './routes/auth.routes.js';
import feedbackRoutes from './routes/feedback.routes.js';

export function createApiApp({ aiOptions = null } = {}) {
  const config = getEnvConfig();
  const app = express();

  app.set('trust proxy', 1);
  if (aiOptions) {
    app.locals.aiOptions = aiOptions;
  }

  // Security headers (frameguard disabled so embedded preview frames render cleanly)
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: false,
      frameguard: false,
    })
  );

  // Configurable CORS (never wildcard with credentials)
  const devDefaults = config.isProduction
    ? []
    : ['http://localhost:5173', 'http://localhost:3000', 'http://127.0.0.1:5173', 'http://127.0.0.1:3000'];

  const allowedOrigins = new Set(
    [...config.frontendUrls, config.appUrl, ...devDefaults]
      .filter(Boolean)
      .map((u) => u.replace(/\/$/, ''))
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/$/, '');
        if (allowedOrigins.has(normalized)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Requested-With', 'X-Setup-Token'],
      exposedHeaders: ['Content-Disposition'],
    })
  );

  // Body parsing with strict size limit
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));
  app.use(cookieParser());

  // Sanitization, CSRF guard, and general rate limiting for API routes
  app.use('/api', sanitizeRequest);
  app.use('/api', csrfProtection);
  app.use('/api', generalApiLimiter);

  // Health check
  app.get('/api/health', async (_req, res) => {
    const db = getDatabaseStatus();
    const env = getEnvConfig();
    const ping = await pingDatabase();
    const healthy = db.ready && ping.ok;
    res.status(healthy ? 200 : 503).json({
      success: healthy,
      service: 'FeedbackIQ API',
      status: healthy ? 'healthy' : 'degraded',
      database: db.state,
      databaseMode: db.mode,
      databaseName: ping.dbName || db.databaseName,
      ping: { ok: ping.ok, ...(ping.error ? { error: ping.error } : {}) },
      persistent: db.persistent && ping.ok,
      ...(db.warning ? { databaseWarning: db.warning } : {}),
      aiProvider: env.aiProvider,
      timestamp: new Date().toISOString(),
    });
  });

  // OpenAPI / Swagger UI documentation
  app.get('/api/docs.json', (_req, res) => res.json(openApiSpec));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec, { explorer: true }));

  // Fail fast with 503 when MongoDB is disconnected (e.g. invalid MONGODB_URI in preview mode)
  app.use('/api', (_req, res, next) => {
    const db = getDatabaseStatus();
    if (!db.ready) {
      return res.status(503).json({
        success: false,
        code: 'DATABASE_UNAVAILABLE',
        message:
          db.warning ||
          'Database is not connected. Verify MONGODB_URI and network access, then restart the server.',
      });
    }
    return next();
  });

  // Core API routers
  app.use('/api/auth', authRoutes);
  app.use('/api/feedback', feedbackRoutes);
  app.use('/api/analytics', analyticsRoutes);

  // Unknown API route handler & centralized error handler
  app.use('/api', notFoundHandler);
  app.use('/api', errorHandler);

  return app;
}
