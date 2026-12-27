import { getAggregatedMatches } from '../../_liveData.js';
import { askGeminiWithLiveGrounding, detectLanguage } from '../../_gemini.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const id = typeof req.query?.id === 'string' ? req.query.id : '';
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const question = String(body.question || '').trim();

    if (!question) {
      res.status(400).json({ error: 'Please provide a question' });
      return;
    }

    const replyLanguage = detectLanguage(question, 'auto');
    const state = await getAggregatedMatches();
    const ai = await askGeminiWithLiveGrounding({
      question,
      matches: state.matches,
      focusMatchId: id || null,
      replyLanguage,
      grandparentMode: false,
    });

    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      answer: ai.answer,
      toolUsed: ai.toolUsed,
      grounded: ai.grounded,
      verifiedData: {
        sources: ai.sources,
        liveMatchCount: state.counts.live,
        feedSources: state.sources,
      },
      provider: ai.provider,
    });
  } catch (err) {
    res.status(502).json({ error: err?.message || 'Ask the Match failed' });
  }
}
