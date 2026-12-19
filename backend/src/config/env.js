import crypto from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config();

const runtimeFallbackJwtSecret = crypto.randomBytes(48).toString('hex');

export function getEnvConfig() {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const isProduction = nodeEnv === 'production';
  const aiProvider = (process.env.AI_PROVIDER || 'mock').toLowerCase().trim();
  const rawPort = (process.env.PORT || '').trim();
  const nginxPort = (process.env.NGINX_PORT || '').trim();
  const defaultAppPort = (process.env.DEFAULT_APP_PORT || '3000').trim();
  const effectivePort =
    nginxPort && rawPort === nginxPort ? defaultAppPort : rawPort || defaultAppPort;
  const port = Number.parseInt(effectivePort, 10) || 3000;
  const aiTimeoutMs = Number.parseInt(process.env.AI_TIMEOUT_MS || '20000', 10) || 20000;

  if (!['mock', 'gemini'].includes(aiProvider)) {
    throw new Error(`Invalid AI_PROVIDER "${aiProvider}". Expected "mock" or "gemini".`);
  }

  const rawMongodbUri = (process.env.MONGODB_URI || '').trim();
  const mongodbUri = rawMongodbUri.replace(/^(["'])(.*)\1$/, '$2').trim();
  // Never silently fall back to an in-memory DB in production!
  const allowInMemoryMongo = isProduction
    ? process.env.ALLOW_IN_MEMORY_MONGO === 'true'
    : process.env.ALLOW_IN_MEMORY_MONGO !== 'false';

  const hasValidJwtSecret = Boolean(
    process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16
  );
  const jwtSecret = hasValidJwtSecret
    ? process.env.JWT_SECRET.trim()
    : runtimeFallbackJwtSecret;

  const frontendUrls = (process.env.FRONTEND_URL || '')
    .split(',')
    .map((u) => u.trim().replace(/\/$/, ''))
    .filter(Boolean);

  return {
    port,
    nodeEnv,
    isProduction,
    mongodbUri,
    allowInMemoryMongo,
    jwtSecret,
    usingEphemeralJwtSecret: !hasValidJwtSecret,
    jwtExpiresIn: (process.env.JWT_EXPIRES_IN || '1d').trim(),
    adminEmail: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
    adminPassword: process.env.ADMIN_PASSWORD || '',
    setupToken: (process.env.SETUP_TOKEN || '').trim(),
    aiProvider,
    geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
    geminiModel: (process.env.GEMINI_MODEL || 'gemini-helium').trim(),
    aiTimeoutMs: Math.min(Math.max(aiTimeoutMs, 1000), 60000),
    frontendUrl: frontendUrls[0] || '',
    frontendUrls,
    appUrl: (process.env.APP_URL || '').trim().replace(/\/$/, ''),
  };
}

export function validateStartupEnv(config = getEnvConfig()) {
  const warnings = [];
  const errors = [];

  if (config.isProduction && !config.mongodbUri && !config.allowInMemoryMongo) {
    errors.push(
      'MONGODB_URI is required in production. Refusing to fall back to an ephemeral in-memory database.'
    );
  }

  if (config.isProduction && config.usingEphemeralJwtSecret) {
    warnings.push(
      'JWT_SECRET is missing or shorter than 16 characters in production. Sessions will invalidate on restart.'
    );
  } else if (config.usingEphemeralJwtSecret) {
    warnings.push(
      'JWT_SECRET is not set (or shorter than 16 chars). Using an ephemeral in-memory secret for local development.'
    );
  }

  if (config.aiProvider === 'gemini' && !config.geminiApiKey) {
    warnings.push(
      'AI_PROVIDER is set to "gemini", but GEMINI_API_KEY is missing. Submissions will be saved as Pending Analysis until a key is configured.'
    );
  }

  if (!config.mongodbUri && config.allowInMemoryMongo) {
    warnings.push(
      'MONGODB_URI is not configured. Running embedded MongoDB (MongoMemoryServer) for development/demo only; data will not persist across restarts.'
    );
  }

  if (config.isProduction && (!config.adminEmail || !config.adminPassword) && !config.setupToken) {
    warnings.push(
      'Neither ADMIN_EMAIL/ADMIN_PASSWORD nor SETUP_TOKEN is set in production. First-run browser setup is disabled until configured.'
    );
  }

  if (errors.length > 0) {
    throw new Error(`Configuration validation failed:\n- ${errors.join('\n- ')}`);
  }

  return warnings;
}
