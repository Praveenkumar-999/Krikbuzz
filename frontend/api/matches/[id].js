import { buildMatchDetail, getAggregatedMatches } from '../_liveData.js';

export default async function handler(req, res) {
  try {
    const id = typeof req.query?.id === 'string' ? req.query.id : '';
    const state = await getAggregatedMatches();
    const match =
      state.matches.find((m) => m.id === id) ||
      state.matches.find((m) => m.status === 'LIVE' || m.status === 'INNINGS_BREAK') ||
      state.matches[0];

    if (!match) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }

    const payload = await buildMatchDetail(match);
    res.setHeader('Cache-Control', 's-maxage=10, stale-while-revalidate=20');
    res.status(200).json(payload);
  } catch (err) {
    res.status(502).json({ error: err?.message || 'Failed to load match details' });
  }
}
