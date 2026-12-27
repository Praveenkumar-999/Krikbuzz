import { Router } from 'express';
import { env } from '../../config/env.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { getSyncStatus, runExternalSyncOnce } from './realFeedSync.service.js';

export const syncRouter = Router();

syncRouter.get('/status', (_req, res) => {
  res.json({
    ...getSyncStatus(),
    demoMatchEnabled: env.demoMatchEnabled,
  });
});

syncRouter.post('/trigger', requireAuth, requireRole('ADMIN'), async (_req, res, next) => {
  try {
    const status = await runExternalSyncOnce();
    res.json(status);
  } catch (err) {
    next(err);
  }
});
