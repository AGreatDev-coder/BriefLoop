import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { logger } from './config/logger.js';
import { createApp } from './app.js';
import { reconcileAllOverdueProjects } from './services/ratingEngine.js';

async function bootstrap() {
  await connectDatabase();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'BriefLoop backend listening');
  });

  // Scheduled server-side reconciliation for overdue project ratings
  const reconcileTimer = setInterval(() => {
    reconcileAllOverdueProjects().catch((err) => {
      logger.error({ err }, 'Scheduled overdue project reconciliation failed');
    });
  }, env.OVERDUE_RECONCILE_INTERVAL_MS);
  reconcileTimer.unref();

  // Run initial reconciliation shortly after startup
  setTimeout(() => {
    reconcileAllOverdueProjects().catch((err) => {
      logger.error({ err }, 'Startup overdue project reconciliation failed');
    });
  }, 2000).unref();

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'Graceful shutdown initiated');
    clearInterval(reconcileTimer);

    server.close(async () => {
      try {
        await disconnectDatabase();
        logger.info('Shutdown complete');
        process.exit(0);
      } catch (err) {
        logger.error({ err }, 'Error during shutdown');
        process.exit(1);
      }
    });

    setTimeout(() => {
      logger.error('Force exiting after shutdown timeout');
      process.exit(1);
    }, 10000).unref();
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.fatal({ err }, 'Failed to start BriefLoop backend');
  process.exit(1);
});
