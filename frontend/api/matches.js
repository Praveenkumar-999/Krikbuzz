import { getAggregatedMatches } from './_liveData.js';

export default async function handler(req, res) {
  try {
    const state = await getAggregatedMatches();
    let matches = state.matches;

    const statusParam = typeof req.query?.status === 'string' ? req.query.status.toUpperCase() : '';
    const categoryParam = typeof req.query?.category === 'string' ? req.query.category.toUpperCase() : '';

    if (statusParam) {
      matches = matches.filter((m) => m.status === statusParam);
    }
    if (categoryParam) {
      matches = matches.filter((m) => m.category === categoryParam);
    }

    res.setHeader('Cache-Control', 's-maxage=12, stale-while-revalidate=30');
    res.status(200).json({ matches, sources: state.sources, lastSyncAt: state.lastSyncAt });
  } catch (err) {
    res.status(502).json({ error: err?.message || 'Failed to load live cricket matches', matches: [] });
  }
}
