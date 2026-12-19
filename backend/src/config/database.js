import mongoose from 'mongoose';
import { logger } from '../utils/logger.js';

let memoryServerInstance = null;
let lastConnectionWarning = null;
let lastConnectionError = null;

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

function getMongoUriHint(rawUri = '') {
  const s = String(rawUri || '').trim();
  if (/^MONGODB_URI\s*=/i.test(s)) {
    return 'Hint: Remove the leading "MONGODB_URI=" prefix from the secret value.';
  }
  if (!/^mongodb(\+srv)?:\/\//i.test(s)) {
    return 'Hint: The value must start with "mongodb+srv://" or "mongodb://".';
  }
  if (/<[^>]*>/.test(s)) {
    return 'Hint: Replace the <...> placeholder brackets with your actual password.';
  }
  const authSourceMatch = s.match(/[?&]authSource=([^&#]+)/i);
  if (authSourceMatch && authSourceMatch[1].toLowerCase() !== 'admin') {
    return 'Hint: MongoDB Atlas users typically authenticate against authSource=admin (or omit authSource).';
  }
  if (/%25(40|23|21|3A|2F|3F|25)/i.test(s)) {
    return 'Hint: Special characters appear to be double-encoded (%25...). Encode once only (e.g. @ -> %40).';
  }
  return 'Hint: The URI format looks valid, so MongoDB Atlas rejected the username or password itself. Verify or reset the user password in Atlas (Database Access), wait ~30 seconds, update MONGODB_URI in the AI Studio Secrets panel, and restart.';
}

function formatMongoConnectionError(err, normalizedUri = '') {
  if (isMongoAuthError(err)) {
    return `MongoDB authentication failed for MONGODB_URI. ${getMongoUriHint(normalizedUri)}`;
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

const DEFAULT_DB_NAME = 'feedbackiq';

export function inspectMongoUri(rawUri = '') {
  const original = String(rawUri || '');
  const trimmed = original.trim();
  const hasLeadingOrTrailingWhitespace = original !== trimmed;
  const hasWrappingQuotes = /^(["'])(.*)\1$/.test(trimmed);
  const hasKeyPrefix = /^MONGODB_URI\s*=/i.test(trimmed);
  const normalized = normalizeMongoUri(trimmed);

  const report = {
    loaded: Boolean(original),
    hasLeadingOrTrailingWhitespace,
    hasWrappingQuotes,
    hasKeyPrefix,
    scheme: null,
    parseOk: false,
    hasUsername: false,
    hasPassword: false,
    usernameLength: 0,
    passwordLength: 0,
    usernameHasWhitespace: false,
    usernameHasPercentEncoding: false,
    passwordHasPercentEncoding: false,
    passwordHasDoubleEncoding: false,
    passwordHasAngleBrackets: false,
    passwordHasRawSpecialChars: false,
    hostSuffix: null,
    pathDbName: null,
    effectiveDbName: DEFAULT_DB_NAME,
    authSource: null,
    retryWrites: null,
    queryKeys: [],
  };

  if (!normalized) return report;

  const schemeMatch = normalized.match(/^(mongodb(?:\+srv)?:)\/\//i);
  report.scheme = schemeMatch ? schemeMatch[1].toLowerCase() : 'invalid';

  try {
    const parsed = new URL(normalized);
    report.parseOk = parsed.protocol === 'mongodb:' || parsed.protocol === 'mongodb+srv:';
    report.hasUsername = Boolean(parsed.username);
    report.hasPassword = Boolean(parsed.password);

    const decodedUser = decodeURIComponent(parsed.username || '');
    report.usernameLength = decodedUser.length;
    report.usernameHasWhitespace = /\s/.test(decodedUser);
    report.usernameHasPercentEncoding = /%[0-9a-f]{2}/i.test(parsed.username || '');

    report.passwordHasPercentEncoding = /%[0-9a-f]{2}/i.test(parsed.password || '');
    report.passwordHasDoubleEncoding = /%25(40|23|21|3A|2F|3F|25)/i.test(parsed.password || '');
    report.passwordHasAngleBrackets = /<|>|%3c|%3e/i.test(parsed.password || '');
    try {
      const decodedPass = decodeURIComponent(parsed.password || '');
      report.passwordLength = decodedPass.length;
      report.passwordHasRawSpecialChars = /[@:/?#\[\]]/.test(parsed.password || '');
    } catch {
      report.passwordLength = (parsed.password || '').length;
      report.passwordHasRawSpecialChars = true;
    }

    report.hostSuffix = parsed.hostname.endsWith('.mongodb.net')
      ? '.mongodb.net'
      : parsed.hostname || null;

    const cleanPath = (parsed.pathname || '').replace(/^\/+|\/+$/g, '');
    report.pathDbName = cleanPath || null;
    report.effectiveDbName = cleanPath || DEFAULT_DB_NAME;

    report.queryKeys = Array.from(parsed.searchParams.keys());
    report.authSource = parsed.searchParams.get('authSource');
    report.retryWrites = parsed.searchParams.get('retryWrites');
  } catch {
    report.parseOk = false;
  }

  return report;
}

export async function pingDatabase() {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return {
      ok: false,
      dbName: null,
      error: lastConnectionError || 'Database is not connected.',
    };
  }
  try {
    const result = await mongoose.connection.db.admin().command({ ping: 1 });
    return {
      ok: result?.ok === 1,
      dbName: mongoose.connection.name || null,
      resultOk: result?.ok ?? null,
    };
  } catch (err) {
    return {
      ok: false,
      dbName: mongoose.connection.name || null,
      errorCode: err?.code ?? null,
      error: String(err?.message || 'Ping failed').replace(
        /mongodb(?:\+srv)?:\/\/[^\s'"]+/gi,
        'mongodb://[REDACTED]'
      ),
    };
  }
}

/**
 * Connects Mongoose to an external MongoDB URI or falls back to an embedded MongoMemoryServer.
 * In production (or when allowInMemoryMongo is false), connection/auth failures throw immediately.
 * @param {{ mongodbUri?: string, allowInMemoryMongo?: boolean, isProduction?: boolean, dbName?: string }} [options]
 */
export async function connectDatabase(options = {}) {
  const {
    mongodbUri = '',
    allowInMemoryMongo = true,
    isProduction = process.env.NODE_ENV === 'production',
    dbName = DEFAULT_DB_NAME,
  } = options;

  if (mongoose.connection.readyState === 1) {
    return {
      mode: memoryServerInstance ? 'in-memory' : 'external',
      name: mongoose.connection.name,
      warning: lastConnectionWarning,
    };
  }

  mongoose.set('strictQuery', true);
  lastConnectionWarning = null;
  lastConnectionError = null;

  const normalizedUri = normalizeMongoUri(mongodbUri);
  const uriInfo = inspectMongoUri(mongodbUri);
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

  const connectOpts = {
    serverSelectionTimeoutMS: 8000,
    maxPoolSize: 10,
    ...(mode === 'external' && !uriInfo.pathDbName ? { dbName } : {}),
  };

  try {
    await mongoose.connect(targetUri, connectOpts);
    const ping = await pingDatabase();
    if (!ping.ok) {
      throw new Error(ping.error || 'MongoDB ping command did not return ok: 1.');
    }
  } catch (err) {
    const cleanMessage = formatMongoConnectionError(err, normalizedUri);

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
      lastConnectionError = cleanMessage;
      const wrappedError = new Error(cleanMessage);
      if (err?.code) wrappedError.code = err.code;
      if (err?.codeName) wrappedError.codeName = err.codeName;
      throw wrappedError;
    }
  }

  logger.info(`Connected to MongoDB (${mode}, db="${mongoose.connection.name}")`);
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
  lastConnectionError = null;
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
    databaseName: mongoose.connection.readyState === 1 ? mongoose.connection.name || null : null,
    persistent: mongoose.connection.readyState === 1 && mode === 'external',
    ready: mongoose.connection.readyState === 1,
    warning: lastConnectionWarning || lastConnectionError,
  };
}
