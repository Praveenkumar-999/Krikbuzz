import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import {
  controlMatchSimulator,
  explainDelivery,
  getCatchupRecovery,
  getMatchBallsSince,
  getMatchCentre,
  getMatchStandings,
  listMatches,
} from './matches.service.js';

export const matchesRouter = Router();

matchesRouter.get('/', async (_req, res, next) => {
  try {
    const matches = await listMatches();
    res.json({ matches });
  } catch (err) {
    next(err);
  }
});

matchesRouter.get('/standings', async (_req, res, next) => {
  try {
    const standings = await getMatchStandings();
    res.json({ standings });
  } catch (err) {
    next(err);
  }
});

matchesRouter.get('/:id', async (req, res, next) => {
  try {
    const data = await getMatchCentre(String(req.params.id));
    res.json(data);
  } catch (err) {
    next(err);
  }
});

matchesRouter.get('/:id/balls', async (req, res, next) => {
  try {
    const sinceRaw = req.query.since;
    const since = sinceRaw !== undefined ? Math.max(0, Number.parseInt(String(sinceRaw), 10) || 0) : 0;
    const result = await getMatchBallsSince(String(req.params.id), since);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

matchesRouter.get('/:id/catchup', async (req, res, next) => {
  try {
    const since = Math.max(0, Number.parseInt(String(req.query.since ?? '0'), 10) || 0);
    const result = await getCatchupRecovery(String(req.params.id), since);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

matchesRouter.post('/:id/explain-ball', async (req, res, next) => {
  try {
    const body = z
      .object({
        seq: z.number().int().positive(),
        language: z.string().optional(),
      })
      .parse(req.body);
    const result = await explainDelivery(String(req.params.id), body.seq, body.language ?? 'en');
    res.json(result);
  } catch (err) {
    next(err);
  }
});

matchesRouter.post(
  '/:id/simulate',
  requireAuth,
  requireRole('ADMIN'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          action: z.enum(['step', 'pause', 'resume', 'burst']).default('step'),
          count: z.number().int().min(1).max(20).optional(),
        })
        .parse(req.body ?? {});
      const result = await controlMatchSimulator(String(req.params.id), body.action, body.count);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);
