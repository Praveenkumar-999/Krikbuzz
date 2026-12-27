import { getAggregatedMatches } from '../_liveData.js';
import { askGeminiWithLiveGrounding, detectLanguage, getTtsCode } from '../_gemini.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const transcript = String(body.transcript || body.question || '').trim();
    const matchId = typeof body.matchId === 'string' ? body.matchId : '';
    const preferredLanguage = typeof body.preferredLanguage === 'string' ? body.preferredLanguage : 'auto';
    const grandparentMode = Boolean(body.grandparentMode);

    if (!transcript) {
      res.status(400).json({ error: 'Please provide a question or transcript' });
      return;
    }

    const detectedLanguage = detectLanguage(transcript, 'auto');
    const replyLanguage = preferredLanguage && preferredLanguage !== 'auto'
      ? preferredLanguage
      : detectedLanguage;

    const state = await getAggregatedMatches();
    const ai = await askGeminiWithLiveGrounding({
      question: transcript,
      matches: state.matches,
      focusMatchId: matchId || null,
      replyLanguage,
      grandparentMode,
    });

    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      transcript,
      detectedLanguage,
      replyLanguage,
      answerText: ai.answer,
      grandparentMode,
      matchId: matchId || state.matches[0]?.id || 'live',
      toolUsed: ai.toolUsed,
      verifiedData: {
        sources: ai.sources,
        liveMatchCount: state.counts.live,
        feedSources: state.sources,
      },
      ttsLangCode: getTtsCode(replyLanguage),
      provider: ai.provider,
    });
  } catch (err) {
    res.status(502).json({ error: err?.message || 'Voice AI failed to answer' });
  }
}
