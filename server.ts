import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { connectDatabase, disconnectDatabase } from './backend/src/config/database.js';
import { getEnvConfig, validateStartupEnv } from './backend/src/config/env.js';
import { createApiApp } from './backend/src/app.js';
import { logger } from './backend/src/utils/logger.js';
import { ensureEnvAdmin } from './backend/scripts/seedAdmin.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const config = getEnvConfig();
  const warnings = validateStartupEnv(config);
  for (const w of warnings) {
    logger.warn(w);
  }

  await connectDatabase({
    mongodbUri: config.mongodbUri,
    allowInMemoryMongo: config.allowInMemoryMongo,
    isProduction: config.isProduction,
  });

  const { Feedback } = await import('./backend/src/models/Feedback.js');
  const { Administrator } = await import('./backend/src/models/Administrator.js');
  await Promise.all([Feedback.init(), Administrator.init()]);

  await ensureEnvAdmin();

  const app = createApiApp();

  const distDir = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(distDir, 'index.html'));

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        return next();
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  const server = app.listen(port, '0.0.0.0', () => {
    logger.info(`FeedbackIQ full-stack server running on http://localhost:${port}`);
    logger.info(`API docs available at http://localhost:${port}/api/docs`);
  });

  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}. Closing server...`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  logger.error(`Failed to start FeedbackIQ server: ${err.message}`);
  process.exit(1);
});
