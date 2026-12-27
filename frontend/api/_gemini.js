// Shared Gemini live-grounded AI helper for Vercel Serverless Functions.
// Combines verified live matches from _liveData.js with Gemini Google Search grounding.
// Never exposes GEMINI_API_KEY to the browser.

const LANG_TTS = {
  en: 'en-IN',
  te: 'te-IN',
  hi: 'hi-IN',
  ta: 'ta-IN',
  kn: 'kn-IN',
  hinglish: 'en-IN',
};

const LANG_NAMES = {
  en: 'English',
  te: 'Telugu (తెలుగు script)',
  hi: 'Hindi (हिन्दी script)',
  ta: 'Tamil (தமிழ் script)',
  kn: 'Kannada (ಕನ್ನಡ script)',
  hinglish: 'Hinglish (natural Hindi+English in Roman script)',
};

export function detectLanguage(text, preferred = 'auto') {
  if (preferred && preferred !== 'auto' && LANG_TTS[preferred]) return preferred;
  const s = String(text || '');
  if (/[\u0C00-\u0C7F]/.test(s)) return 'te';
  if (/[\u0900-\u097F]/.test(s)) return 'hi';
  if (/[\u0B80-\u0BFF]/.test(s)) return 'ta';
  if (/[\u0C80-\u0CFF]/.test(s)) return 'kn';
  if (/\b(entha|cheppu|evaru|matchu|win\s+ayyara|parugulu|viketlu)\b/i.test(s)) return 'te';
  if (/\b(kitna|kya|kaun|batao|jeeta|khel|hai|score\s+kya)\b/i.test(s)) return 'hinglish';
  return 'en';
}

export function getTtsCode(lang) {
  return LANG_TTS[lang] || 'en-IN';
}

function summarizeMatchesForPrompt(matches, focusMatchId) {
  const focus = focusMatchId ? matches.find((m) => m.id === focusMatchId) : null;
  const lines = [];
  if (focus) {
    lines.push(`FOCUSED MATCH: ${focus.title} | Status: ${focus.status} | Score: ${focus.liveScoreText} | Result: ${focus.resultSummary || 'In progress'} | Venue: ${focus.venue}`);
  }
  const live = matches.filter((m) => m.status === 'LIVE' || m.status === 'INNINGS_BREAK').slice(0, 12);
  if (live.length) {
    lines.push(`LIVE MATCHES (${live.length}):`);
    for (const m of live) {
      lines.push(`- ${m.title}: ${m.liveScoreText} (${m.status}${m.resultSummary ? `, ${m.resultSummary}` : ''})`);
    }
  }
  const completed = matches.filter((m) => m.status === 'COMPLETED').slice(0, 6);
  if (completed.length) {
    lines.push('RECENT RESULTS:');
    for (const m of completed) {
      lines.push(`- ${m.title}: ${m.resultSummary || m.liveScoreText}`);
    }
  }
  const upcoming = matches.filter((m) => m.status === 'UPCOMING').slice(0, 6);
  if (upcoming.length) {
    lines.push('UPCOMING:');
    for (const m of upcoming) {
      lines.push(`- ${m.title} (${m.scheduledAt})`);
    }
  }
  return lines.join('\n');
}

function buildDeterministicFallback(question, matches, focusMatchId, lang) {
  const q = question.toLowerCase();
  const focus = focusMatchId ? matches.find((m) => m.id === focusMatchId) : null;
  const live = matches.filter((m) => m.status === 'LIVE' || m.status === 'INNINGS_BREAK');

  if (/\b(live|how many)\b/i.test(q) && /\bmatch/i.test(q)) {
    const top = live.slice(0, 3).map((m) => `${m.title} (${m.liveScoreText})`).join('; ');
    return live.length
      ? `There are ${live.length} live matches right now. Top games: ${top}.`
      : 'No live matches are currently listed in the feed.';
  }

  // Try matching a team name from question
  const hit = matches.find((m) => {
    const tokens = [m.teamAName, m.teamBName, m.teamAShort, m.teamBShort]
      .map((t) => (t || '').toLowerCase())
      .filter((t) => t.length >= 2);
    return tokens.some((tok) => new RegExp(`\\b${tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(q));
  }) || focus || live[0];

  if (hit) {
    const base = `${hit.title} — ${hit.liveScoreText}${hit.resultSummary ? `. ${hit.resultSummary}` : ''}.`;
    if (lang === 'te') return `${hit.teamAName} మరియు ${hit.teamBName}: ${hit.liveScoreText}. ${hit.resultSummary || ''}`.trim();
    return base;
  }

  return "I don't have enough verified match data to answer that accurately.";
}

export async function askGeminiWithLiveGrounding({
  question,
  matches = [],
  focusMatchId = null,
  replyLanguage = 'en',
  grandparentMode = false,
}) {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const contextText = summarizeMatchesForPrompt(matches, focusMatchId);

  if (!apiKey) {
    return {
      answer: buildDeterministicFallback(question, matches, focusMatchId, replyLanguage),
      provider: 'grounded-fallback',
      toolUsed: 'live_feed_lookup',
      grounded: true,
      sources: [],
    };
  }

  const styleLine = grandparentMode
    ? 'Use very simple, warm, jargon-free sentences suitable for an elderly or first-time cricket listener. Avoid terms like NRR, strike rate, or economy.'
    : 'Be concise (2–4 natural spoken sentences), factual, and crisp.';

  const systemPrompt = [
    'You are Krikbuzz Voice AI, a factual real-time cricket companion.',
    `Reply strictly in ${LANG_NAMES[replyLanguage] || 'English'}. Do not mistranslate player or team names.`,
    styleLine,
    'Use the verified live match feed below AND Google Search grounding when needed for live scores, recent results, player stats, or current cricket news.',
    'Never invent scores, wickets, overs, player names, or statistics. If neither the feed nor live search verifies the answer, say: "I don\'t have enough verified match data to answer that accurately."',
    '',
    'VERIFIED LIVE FEED SNAPSHOT:',
    contextText || 'No live matches loaded.',
  ].join('\n');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  // Try with Google Search grounding first, then fall back to standard Gemini if search tool unavailable
  const attempts = [
    {
      useSearch: true,
      body: {
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: question }] }],
        tools: [{ google_search: {} }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 320 },
      },
    },
    {
      useSearch: false,
      body: {
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: question }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 320 },
      },
    },
  ];

  for (const attempt of attempts) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 9000);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(attempt.body),
        signal: ctrl.signal,
      });
      if (!res.ok) continue;
      const data = await res.json();
      const cand = data?.candidates?.[0];
      const text = (cand?.content?.parts || [])
        .map((p) => p.text || '')
        .join('')
        .trim();
      if (!text) continue;

      const chunks = cand?.groundingMetadata?.groundingChunks || [];
      const sources = chunks
        .map((c) => ({ title: c.web?.title || '', uri: c.web?.uri || '' }))
        .filter((s) => s.uri)
        .slice(0, 4);

      return {
        answer: text,
        provider: attempt.useSearch ? `gemini-live-search (${model})` : `gemini (${model})`,
        toolUsed: attempt.useSearch ? 'google_search_grounding' : 'live_feed_context',
        grounded: true,
        sources,
      };
    } catch {
      // Try next fallback
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    answer: buildDeterministicFallback(question, matches, focusMatchId, replyLanguage),
    provider: 'grounded-fallback',
    toolUsed: 'live_feed_lookup',
    grounded: true,
    sources: [],
  };
}
