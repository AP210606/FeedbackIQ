import { connectDatabase, disconnectDatabase } from './config/database.js';
import { getEnvConfig, validateStartupEnv } from './config/env.js';
import { createApiApp } from './app.js';
import { logger } from './utils/logger.js';
import { ensureEnvAdmin } from '../scripts/seedAdmin.js';

async function bootstrap() {
  const config = getEnvConfig();
  const warnings = validateStartupEnv(config);
  warnings.forEach((w) => logger.warn(w));

  await connectDatabase({
    mongodbUri: config.mongodbUri,
    allowInMemoryMongo: config.allowInMemoryMongo,
    isProduction: config.isProduction,
  });

  const { Feedback } = await import('./models/Feedback.js');
  const { Administrator } = await import('./models/Administrator.js');
  await Promise.all([Feedback.init(), Administrator.init()]);

  await ensureEnvAdmin();

  const app = createApiApp();
  const port = Number(process.env.BACKEND_PORT || process.env.PORT || 5000);

  const server = app.listen(port, '0.0.0.0', () => {
    logger.info(`FeedbackIQ standalone backend listening on port ${port}`);
    logger.info(`Swagger documentation available at http://localhost:${port}/api/docs`);
  });

  const shutdown = async (signal) => {
    logger.info(`Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((err) => {
  logger.error(`Startup failed: ${err.message}`);
  process.exit(1);
});
