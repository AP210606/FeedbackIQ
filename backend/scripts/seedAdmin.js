import bcrypt from 'bcryptjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { getEnvConfig } from '../src/config/env.js';
import { Administrator } from '../src/models/Administrator.js';
import { logger } from '../src/utils/logger.js';

const BCRYPT_ROUNDS = 12;

export async function ensureEnvAdmin() {
  const config = getEnvConfig();
  if (!config.adminEmail || !config.adminPassword) {
    return { seeded: false, reason: 'ADMIN_EMAIL or ADMIN_PASSWORD not configured' };
  }

  if (config.adminPassword.length < 8) {
    logger.warn('ADMIN_PASSWORD is shorter than 8 characters; skipping automatic admin seed.');
    return { seeded: false, reason: 'ADMIN_PASSWORD too short' };
  }

  const password_hash = await bcrypt.hash(config.adminPassword, BCRYPT_ROUNDS);
  const existing = await Administrator.findOne({ email: config.adminEmail });

  if (existing) {
    existing.password_hash = password_hash;
    existing.is_active = true;
    await existing.save();
    return { seeded: false, updated: true, email: config.adminEmail };
  }

  await Administrator.create({
    name: 'FeedbackIQ Administrator',
    email: config.adminEmail,
    password_hash,
    role: 'admin',
  });
  logger.info('Initial administrator account seeded from environment variables.');
  return { seeded: true, email: config.adminEmail };
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  (async () => {
    const config = getEnvConfig();
    if (!config.mongodbUri) {
      throw new Error('Set MONGODB_URI in your environment before running seedAdmin.js.');
    }
    if (!config.adminEmail || !config.adminPassword) {
      throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD before running seedAdmin.js.');
    }
    await connectDatabase({ mongodbUri: config.mongodbUri, allowInMemoryMongo: false });
    const result = await ensureEnvAdmin();
    console.log('Admin seed result:', result);
    await disconnectDatabase();
  })().catch((err) => {
    console.error('Admin seed failed:', err.message);
    process.exit(1);
  });
}
