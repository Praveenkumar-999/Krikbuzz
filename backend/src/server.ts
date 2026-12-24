import http from 'node:http';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { closeDatabase, initDatabase } from './database/prisma.js';
import { seedDatabase } from './database/seed.js';
import { closePubSub, initPubSub } from './services/pubsub.js';
import { wsHub } from './websocket/wsHub.js';
import { startSimulatorLoop, stopSimulatorLoop } from './modules/simulator/ballSimulator.js';
import { startExternalSyncLoop, stopExternalSyncLoop } from './modules/sync/realFeedSync.service.js';
import { createApp } from './app.js';

async function bootstrap() {
  await initDatabase();
  await initPubSub();
  await seedDatabase();

  const app = createApp();
  const server = http.createServer(app);
  wsHub.attach(server);

  await new Promise<void>((resolve) => {
    server.listen(env.port, () => {
      logger.info('KRIKBUZZ LIVE API & WebSocket server listening', {
        port: env.port,
        wsPath: '/ws',
      });
      resolve();
    });
  });

  startSimulatorLoop();
  startExternalSyncLoop();

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info('Graceful shutdown initiated', { signal });
    stopSimulatorLoop();
    stopExternalSyncLoop();
    await wsHub.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await closePubSub();
    await closeDatabase();
    logger.info('Shutdown complete');
    process.exit(0);
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
}

bootstrap().catch((err) => {
  logger.error('Fatal startup error', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
