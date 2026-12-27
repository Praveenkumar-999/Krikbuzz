import { buildSeriesList, getAggregatedMatches } from './_liveData.js';

export default async function handler(req, res) {
  try {
    const state = await getAggregatedMatches();
    const series = buildSeriesList(state.matches);
    res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=60');
    res.status(200).json({ series });
  } catch (err) {
    res.status(502).json({ error: err?.message || 'Failed to load series directory', series: [] });
  }
}
