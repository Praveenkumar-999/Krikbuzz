import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../middleware/auth.js';
import {
  getMatchLeaderboard,
  submitPrediction,
  submitPredictionSchema,
} from './predictions.service.js';

export const predictionsRouter = Router();

predictionsRouter.post('/:id/predictions', requireAuth, async (req, res, next) => {
  try {
    const parsed = submitPredictionSchema.parse(req.body);
    const prediction = await submitPrediction(req.user!.id, String(req.params.id), parsed);
    res.status(201).json({ prediction });
  } catch (err) {
    next(err);
  }
});

predictionsRouter.get('/:id/leaderboard', optionalAuth, async (req, res, next) => {
  try {
    const data = await getMatchLeaderboard(String(req.params.id), req.user?.id);
    res.json(data);
  } catch (err) {
    next(err);
  }
});
