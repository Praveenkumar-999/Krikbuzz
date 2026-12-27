import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { matchesRouter } from './modules/matches/matches.routes.js';
import { predictionsRouter } from './modules/predictions/predictions.routes.js';
import { chatRouter } from './modules/chat/chat.routes.js';
import { askRouter } from './modules/ai/ask.routes.js';
import { voiceRouter } from './modules/voice/voice.routes.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { syncRouter } from './modules/sync/sync.routes.js';
import { seriesRouter } from './modules/sync/series.routes.js';
import { playersRouter } from './modules/players/players.routes.js';
import { wsHub } from './websocket/wsHub.js';
import { getPubSub } from './services/pubsub.js';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        if (env.corsOrigins.includes(origin) || env.nodeEnv === 'development' || env.nodeEnv === 'test') {
          return cb(null, true);
        }
        return cb(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })
  );
  app.use(compression());
  app.use(express.json({ limit: '1mb' }));

  // Mandatory strict health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/system/health', (_req, res) => {
    res.json({
      status: 'ok',
      pubsub: getPubSub().mode,
      websocket: wsHub.getMetrics(),
      uptimeSeconds: Math.round(process.uptime()),
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/matches', matchesRouter);
  app.use('/api/matches', predictionsRouter);
  app.use('/api/matches', chatRouter);
  app.use('/api/matches', askRouter);
  app.use('/api/voice', voiceRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/sync', syncRouter);
  app.use('/api/series', seriesRouter);
  app.use('/api/players', playersRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'API route not found', code: 'NOT_FOUND' });
  });

  app.use(errorHandler);
  return app;
}
