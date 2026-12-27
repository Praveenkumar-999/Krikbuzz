import { Router } from 'express';
import { getSeriesDetail, getSeriesDirectory, getSeriesPointsTable } from './series.service.js';

export const seriesRouter = Router();

seriesRouter.get('/', async (_req, res, next) => {
  try {
    const series = await getSeriesDirectory();
    res.json({ series });
  } catch (err) {
    next(err);
  }
});

seriesRouter.get('/:seriesId', async (req, res, next) => {
  try {
    const seriesId = Number.parseInt(String(req.params.seriesId), 10);
    if (!Number.isFinite(seriesId) || seriesId <= 0) {
      res.status(400).json({ error: 'Invalid seriesId' });
      return;
    }
    const detail = await getSeriesDetail(seriesId);
    res.json(detail);
  } catch (err) {
    next(err);
  }
});

seriesRouter.get('/:seriesId/points-table', async (req, res, next) => {
  try {
    const seriesId = Number.parseInt(String(req.params.seriesId), 10);
    if (!Number.isFinite(seriesId) || seriesId <= 0) {
      res.status(400).json({ error: 'Invalid seriesId' });
      return;
    }
    const table = await getSeriesPointsTable(seriesId);
    res.json(table);
  } catch (err) {
    next(err);
  }
});
