import mongoose from 'mongoose';
import { logger } from '../utils/logger.js';

let memoryServerInstance = null;
let lastConnectionWarning = null;

function normalizeMongoUri(rawUri = '') {
  return String(rawUri || '')
    .trim()
    .replace(/^(["'])(.*)\1$/, '$2')
    .trim();
}

function isMongoAuthError(err) {
  const msg = String(err?.message || '');
  return (
    err?.code === 18 ||
    err?.code === 8000 ||
    err?.codeName === 'AuthenticationFailed' ||
    /bad auth|authentication failed|auth failed/i.test(msg)
  );
}

function formatMongoConnectionError(err) {
  if (isMongoAuthError(err)) {
    return (
      'MongoDB authentication failed for MONGODB_URI. ' +
      'Verify the database user username/password in MongoDB Atlas (Database Access), ' +
      'remove any < > placeholder brackets or wrapping quotes, ' +
      'URL-encode special characters in the password (e.g. @ -> %40, : -> %3A, # -> %23), ' +
      'and confirm authSource/database name.'
    );
  }
  const msg = String(err?.message || 'Unknown MongoDB connection error');
  // Redact any accidental credential-bearing URI fragments
  return msg.replace(/mongodb(?:\+srv)?:\/\/[^\s'"]+/gi, 'mongodb://[REDACTED]');
}

async function startEmbeddedMongo() {
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  memoryServerInstance = await MongoMemoryServer.create({
    instance: { dbName: 'feedbackiq' },
  });
  return memoryServerInstance.getUri();
}

/**
 * Connects Mongoose to an external MongoDB URI or falls back to an embedded MongoMemoryServer.
 * In production (or when allowInMemoryMongo is false), connection/auth failures throw immediately.
 * @param {{ mongodbUri?: string, allowInMemoryMongo?: boolean, isProduction?: boolean }} [options]
 */
export async function connectDatabase(options = {}) {
  const {
    mongodbUri = '',
    allowInMemoryMongo = true,
    isProduction = process.env.NODE_ENV === 'production',
  } = options;

  if (mongoose.connection.readyState === 1) {
    return {
      mode: memoryServerInstance ? 'in-memory' : 'external',
      uri: mongoose.connection.host,
      warning: lastConnectionWarning,
    };
  }

  mongoose.set('strictQuery', true);
  lastConnectionWarning = null;

  const normalizedUri = normalizeMongoUri(mongodbUri);
  let targetUri = normalizedUri;
  let mode = 'external';

  if (!targetUri) {
    if (!allowInMemoryMongo || isProduction) {
      throw new Error('MONGODB_URI is required when in-memory MongoDB fallback is disabled.');
    }

    targetUri = await startEmbeddedMongo();
    mode = 'in-memory';
    logger.info('Embedded MongoDB engine initialized for FeedbackIQ');
  }

  try {
    await mongoose.connect(targetUri, {
      serverSelectionTimeoutMS: 8000,
      maxPoolSize: 10,
    });
  } catch (err) {
    const cleanMessage = formatMongoConnectionError(err);

    if (mode === 'external' && allowInMemoryMongo && !isProduction) {
      const authFailed = isMongoAuthError(err);
      logger.warn(`${cleanMessage}`);
      logger.warn(
        'Falling back to embedded in-memory MongoDB for development/preview so the app remains accessible. Data will NOT persist across restarts until MONGODB_URI is fixed.'
      );
      lastConnectionWarning = authFailed
        ? 'External MONGODB_URI authentication failed; running temporary in-memory database for development/preview. Update MONGODB_URI credentials for persistent storage.'
        : 'External MONGODB_URI could not be reached; running temporary in-memory database for development/preview. Verify MONGODB_URI and Atlas network access for persistent storage.';

      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect().catch(() => {});
      }

      targetUri = await startEmbeddedMongo();
      mode = 'in-memory';
      await mongoose.connect(targetUri, {
        serverSelectionTimeoutMS: 8000,
        maxPoolSize: 10,
      });
    } else {
      const wrappedError = new Error(cleanMessage);
      if (err?.code) wrappedError.code = err.code;
      throw wrappedError;
    }
  }

  logger.info(`Connected to MongoDB (${mode})`);
  return { mode, name: mongoose.connection.name, warning: lastConnectionWarning };
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServerInstance) {
    await memoryServerInstance.stop();
    memoryServerInstance = null;
  }
  lastConnectionWarning = null;
}

export function getDatabaseStatus() {
  const readyStateMap = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  const mode = memoryServerInstance ? 'in-memory' : 'external';
  return {
    state: readyStateMap[mongoose.connection.readyState] || 'unknown',
    mode,
    persistent: mongoose.connection.readyState === 1 && mode === 'external',
    ready: mongoose.connection.readyState === 1,
    warning: lastConnectionWarning,
  };
}
