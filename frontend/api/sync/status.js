import { getAggregatedMatches } from '../_liveData.js';

export default async function handler(req, res) {
  try {
    const state = await getAggregatedMatches();
    res.setHeader('Cache-Control', 's-maxage=10, stale-while-revalidate=20');
    res.status(200).json({
      enabled: true,
      demoMatchEnabled: false,
      provider: state.sources.join(', ') || 'espncricinfo_rss',
      sources: state.sources,
      lastSyncAt: state.lastSyncAt,
      counts: state.counts,
      mode: 'vercel-serverless-live',
    });
  } catch (err) {
    res.status(200).json({
      enabled: true,
      demoMatchEnabled: false,
      provider: 'unavailable',
      lastSyncAt: null,
      error: err?.message || 'Sync failed',
    });
  }
}
