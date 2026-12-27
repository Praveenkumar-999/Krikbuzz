import { getPrisma } from '../../database/prisma.js';
import { askMatchQuestion, REFUSAL_MESSAGE } from '../ai/askMatch.service.js';
import { generateWithAI, transcribeAudioWithGemini } from '../ai/aiProvider.js';
import { buildScorecardsForMatch, computeWhatChanged, formatOvers, type ExternalInningsScorecard } from '../matches/cricketEngine.js';

export type SupportedVoiceLang = 'en' | 'te' | 'hi' | 'ta' | 'kn' | 'hinglish';

export interface VoiceQueryResult {
  transcript: string;
  detectedLanguage: SupportedVoiceLang;
  replyLanguage: SupportedVoiceLang;
  answerText: string;
  simpleExplanation?: string;
  grandparentMode: boolean;
  matchId: string;
  toolUsed: string;
  verifiedData: Record<string, unknown>;
  ttsLangCode: string;
  provider: string;
}

export const TTS_LOCALE_MAP: Record<SupportedVoiceLang, string> = {
  en: 'en-IN',
  te: 'te-IN',
  hi: 'hi-IN',
  ta: 'ta-IN',
  kn: 'kn-IN',
  hinglish: 'hi-IN',
};

export function detectLanguageFromText(text: string): SupportedVoiceLang {
  if (/[\u0C00-\u0C7F]/.test(text)) return 'te'; // Telugu script
  if (/[\u0900-\u097F]/.test(text)) return 'hi'; // Devanagari Hindi
  if (/[\u0B80-\u0BFF]/.test(text)) return 'ta'; // Tamil script
  if (/[\u0C80-\u0CFF]/.test(text)) return 'kn'; // Kannada script

  const lower = text.toLowerCase();
  // Tenglish / Romanized Telugu markers
  if (/\b(entha|cheppu|cheppandi|poyayi|parugulu|evaru|aata|gelustundi|naaku|malli)\b/i.test(lower)) {
    return 'te';
  }
  // Hinglish markers
  if (/\b(kitna|kitne|kaun|kya|batao|bhai|chahiye|hai|hua|khel|jeetega|aaj)\b/i.test(lower)) {
    return 'hinglish';
  }
  // Tanglish markers
  if (/\b(evvalavu|yaaru|sollunga|adutha|pandhu)\b/i.test(lower)) {
    return 'ta';
  }
  // Kanglish markers
  if (/\b(yestu|yaaru|heli|aata)\b/i.test(lower)) {
    return 'kn';
  }
  return 'en';
}

function buildMultilingualScoreReply(
  lang: SupportedVoiceLang,
  grandparentMode: boolean,
  data: {
    teamName: string;
    runs: number;
    wickets: number;
    overs: string;
    completedOvers: number;
    runRate: number;
    target: number | null;
    requiredRunRate: number | null;
    runsNeeded: number | null;
    ballsRemaining: number | null;
    strikerName: string;
    strikerRuns: number;
    strikerBalls: number;
    status: string;
  }
): string {
  const teamDisplay =
    data.teamName === 'India'
      ? lang === 'te'
        ? 'భారత్'
        : lang === 'hi' || lang === 'hinglish'
          ? 'भारत'
          : lang === 'ta'
            ? 'இந்தியா'
            : lang === 'kn'
              ? 'ಭಾರತ'
              : 'India'
      : data.teamName;

  if (lang === 'te') {
    if (grandparentMode) {
      const wicketWord = data.wickets === 1 ? 'వికెట్' : 'వికెట్లు';
      const overWord = data.completedOvers === 1 ? 'ఓవర్ పూర్తయింది' : 'ఓవర్లు పూర్తయ్యాయి';
      const base = `${teamDisplay} ప్రస్తుతం ${data.runs} పరుగులు చేసింది. ${data.wickets} ${wicketWord} కోల్పోయింది. ${data.completedOvers} ${overWord}.`;
      if (data.target && data.requiredRunRate !== null) {
        const roundedRrr = Math.ceil(data.requiredRunRate);
        return `${base} ${teamDisplay} గెలవాలంటే ప్రతి ఓవర్‌లో సగటున ${roundedRrr} పరుగులు చేయాలి.`;
      }
      return `${base} ${data.strikerName} ప్రస్తుతం ${data.strikerRuns} పరుగులతో ఆడుతున్నారు.`;
    }
    return `${teamDisplay} స్కోర్ ${data.runs}/${data.wickets} (${data.overs} ఓవర్లు, రన్ రేట్ ${data.runRate}). ${data.strikerName} ${data.strikerRuns} పరుగులతో క్రీజ్‌లో ఉన్నారు.`;
  }

  if (lang === 'hi' || lang === 'hinglish') {
    if (grandparentMode) {
      const base = `${teamDisplay} ने अभी ${data.runs} रन बनाए हैं और ${data.wickets} विकेट गिरे हैं। ${data.completedOvers} ओवर पूरे हो गए हैं।`;
      if (data.target && data.requiredRunRate !== null) {
        const roundedRrr = Math.ceil(data.requiredRunRate);
        return `${base} जीतने के लिए हर ओवर में लगभग ${roundedRrr} रन बनाने होंगे।`;
      }
      return `${base} ${data.strikerName} ${data.strikerRuns} रन बनाकर खेल रहे हैं।`;
    }
    return `${teamDisplay} का स्कोर ${data.runs}/${data.wickets} है (${data.overs} ओवर, रन रेट ${data.runRate})। ${data.strikerName} ${data.strikerRuns} रन पर नाबाद हैं।`;
  }

  if (lang === 'ta') {
    if (grandparentMode) {
      return `${teamDisplay} தற்போது ${data.runs} ரன்கள் எடுத்துள்ளது. ${data.wickets} விக்கெட்டுகள் இழந்துள்ளது. ${data.completedOvers} ஓவர்கள் முடிந்துள்ளன. ${data.strikerName} ${data.strikerRuns} ரன்களுடன் விளையாடுகிறார்.`;
    }
    return `${teamDisplay} ஸ்கோர் ${data.runs}/${data.wickets} (${data.overs} ஓவர்கள்). ${data.strikerName} ${data.strikerRuns} ரன்கள் எடுத்துள்ளார்.`;
  }

  if (lang === 'kn') {
    if (grandparentMode) {
      return `${teamDisplay} ಸದ್ಯಕ್ಕೆ ${data.runs} ರನ್ ಮಾಡಿದೆ. ${data.wickets} ವಿಕೆಟ್ ಕಳೆದುಕೊಂಡಿದೆ. ${data.completedOvers} ಓವರ್ ಪೂರ್ಣಗೊಂಡಿವೆ. ${data.strikerName} ${data.strikerRuns} ರನ್ ಗಳಿಸಿ ಆಡುತ್ತಿದ್ದಾರೆ.`;
    }
    return `${teamDisplay} ಸ್ಕೋರ್ ${data.runs}/${data.wickets} (${data.overs} ಓವರ್). ${data.strikerName} ${data.strikerRuns} ರನ್ ಗಳಿಸಿದ್ದಾರೆ.`;
  }

  if (grandparentMode) {
    const base = `${teamDisplay} has scored ${data.runs} runs and lost ${data.wickets} wicket${data.wickets === 1 ? '' : 's'} after ${data.completedOvers} completed overs.`;
    if (data.target && data.requiredRunRate !== null) {
      return `${base} To win, ${teamDisplay} needs about ${Math.ceil(data.requiredRunRate)} runs every over.`;
    }
    return `${base} ${data.strikerName} is batting on ${data.strikerRuns} runs.`;
  }

  return `${teamDisplay} is ${data.runs}/${data.wickets} in ${data.overs} overs (run rate ${data.runRate}). ${data.strikerName} is on ${data.strikerRuns} off ${data.strikerBalls} balls.`;
}

function localizeVerifiedAnswer(
  lang: SupportedVoiceLang,
  toolUsed: string,
  verifiedData: Record<string, unknown>,
  englishAnswer: string,
  grandparentMode: boolean
): string {
  if (englishAnswer === REFUSAL_MESSAGE) {
    if (lang === 'te') return 'క్షమించండి, ఈ ప్రశ్నకు ఖచ్చితమైన మ్యాచ్ డేటా అందుబాటులో లేదు.';
    if (lang === 'hi' || lang === 'hinglish') return 'माफ़ कीजिए, इस सवाल के लिए पर्याप्त सत्यापित मैच डेटा उपलब्ध नहीं है।';
    if (lang === 'ta') return 'மன்னிக்கவும், இதற்கு சரிபார்க்கப்பட்ட போட்டித் தகவல் இல்லை.';
    if (lang === 'kn') return 'ಕ್ಷಮಿಸಿ, ಈ ಪ್ರಶ್ನೆಗೆ ಪರಿಶೀಲಿಸಿದ ಪಂದ್ಯದ ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ.';
    return REFUSAL_MESSAGE;
  }

  if (toolUsed === 'player_lookup' && verifiedData.player) {
    const bat = verifiedData.batting as { name: string; runs: number; balls: number } | null;
    const bowl = verifiedData.bowling as { name: string; wickets: number; runsConceded: number; overs: string } | null;
    const player = String(verifiedData.player);
    if (lang === 'te') {
      if (bat) return `${player} ప్రస్తుతం ${bat.runs} పరుగులు చేశాడు (${bat.balls} బంతుల్లో).`;
      if (bowl) return `${player} ${bowl.overs} ఓవర్లలో ${bowl.wickets} వికెట్లు తీశాడు (${bowl.runsConceded} పరుగులు).`;
    }
    if (lang === 'hi' || lang === 'hinglish') {
      if (bat) return `${player} ने अभी तक ${bat.balls} गेंदों में ${bat.runs} रन बनाए हैं।`;
      if (bowl) return `${player} ने ${bowl.overs} ओवर में ${bowl.wickets} विकेट लिए हैं।`;
    }
    if (lang === 'ta' && bat) return `${player} தற்போது ${bat.balls} பந்துகளில் ${bat.runs} ரன்கள் எடுத்துள்ளார்.`;
    if (lang === 'kn' && bat) return `${player} ಇದುವರೆಗೆ ${bat.balls} ಎಸೆತಗಳಲ್ಲಿ ${bat.runs} ರನ್ ಗಳಿಸಿದ್ದಾರೆ.`;
  }

  if (toolUsed === 'most_wickets') {
    const totalW = Number(verifiedData.currentInningsWickets ?? 0);
    const last = verifiedData.lastWicket as { batsman: string; bowler: string; dismissalType: string } | null;
    if (lang === 'te') {
      return last
        ? `ప్రస్తుత ఇన్నింగ్స్‌లో ${totalW} వికెట్లు పడ్డాయి. చివరి వికెట్: ${last.bowler} బౌలింగ్‌లో ${last.batsman} (${last.dismissalType}) అవుటయ్యాడు.`
        : `ప్రస్తుత ఇన్నింగ్స్‌లో ఇప్పటివరకు ${totalW} వికెట్లు పడ్డాయి.`;
    }
    if (lang === 'hi' || lang === 'hinglish') {
      return last
        ? `इस पारी में ${totalW} विकेट गिरे हैं। आखिरी विकेट ${last.batsman} का था, जिन्हें ${last.bowler} ने आउट किया।`
        : `इस पारी में अभी तक ${totalW} विकेट गिरे हैं।`;
    }
  }

  if (toolUsed === 'top_scorer') {
    const top = verifiedData.topScorer as { name: string; runs: number; balls: number } | undefined;
    if (top) {
      if (lang === 'te') return `${top.name} అత్యధికంగా ${top.runs} పరుగులు (${top.balls} బంతుల్లో) చేసి టాప్ స్కోరర్‌గా ఉన్నాడు.`;
      if (lang === 'hi' || lang === 'hinglish') return `${top.name} ${top.balls} गेंदों में ${top.runs} रन बनाकर शीर्ष स्कोरर हैं।`;
    }
  }

  if (grandparentMode && lang === 'en') {
    return englishAnswer.replace(/CRR\s*/gi, 'current pace ').replace(/SR\s*/gi, 'scoring speed ');
  }

  return englishAnswer;
}

function matchesTeamWord(lowerText: string, name: string, shortCode: string): boolean {
  const n = name.trim().toLowerCase();
  if (n.length >= 3 && lowerText.includes(n)) return true;
  const s = shortCode.trim().toLowerCase();
  if (s.length >= 2) {
    const rx = new RegExp(`\\b${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    return rx.test(lowerText);
  }
  return false;
}

export async function resolveMatchByMention(transcript: string, fallbackMatchId = 'demo'): Promise<{
  matchId: string;
  ambiguous: boolean;
  message?: string;
}> {
  const prisma = getPrisma();
  // Sort newest first so queries like "India vs Sri Lanka" resolve to the LATEST match (e.g. 2nd T20I, not older ODI)
  const matches = await prisma.match.findMany({ orderBy: { scheduledAt: 'desc' } });
  const lower = transcript.toLowerCase();

  const pickBest = (list: typeof matches) =>
    list.find((m) => m.status === 'LIVE' || m.status === 'INNINGS_BREAK') ??
    list.find((m) => m.status === 'COMPLETED') ??
    list[0];

  // Check explicit team pairs first
  const pairHits = matches.filter(
    (m) =>
      matchesTeamWord(lower, m.teamAName, m.teamAShort) &&
      matchesTeamWord(lower, m.teamBName, m.teamBShort)
  );
  if (pairHits.length > 0) {
    return { matchId: pickBest(pairHits).id, ambiguous: false };
  }

  // Check single team mention (e.g. "India")
  const teamHits = matches.filter(
    (m) =>
      matchesTeamWord(lower, m.teamAName, m.teamAShort) ||
      matchesTeamWord(lower, m.teamBName, m.teamBShort)
  );
  if (teamHits.length > 0) {
    return { matchId: pickBest(teamHits).id, ambiguous: false };
  }

  const fallback =
    matches.find((m) => m.id === fallbackMatchId) ??
    pickBest(matches);

  return { matchId: fallback?.id ?? fallbackMatchId, ambiguous: false };
}

export async function handleVoiceQuery(params: {
  matchId: string;
  transcript: string;
  preferredLanguage?: string;
  grandparentMode?: boolean;
}): Promise<VoiceQueryResult> {
  const transcript = params.transcript.trim();
  const lower = transcript.toLowerCase();
  const detectedLanguage = detectLanguageFromText(transcript);
  const replyLanguage: SupportedVoiceLang =
    params.preferredLanguage && params.preferredLanguage !== 'auto'
      ? (params.preferredLanguage as SupportedVoiceLang)
      : detectedLanguage;
  const grandparentMode = Boolean(params.grandparentMode);

  const prisma = getPrisma();
  const allDbMatches = await prisma.match.findMany({
    include: { innings: { orderBy: { inningsNumber: 'asc' } } },
    orderBy: [{ completedAt: 'desc' }, { scheduledAt: 'desc' }],
  });

  // 1. GLOBAL LIVE MATCHES QUESTION ("how many matches are live", "what is live")
  if (/how\s+many\s+matches.*live|which\s+match.*live|what.*live\s+now|live\s+matches|ఎన్ని\s*మ్యాచ్.*లైవ్|कितने\s*मैच\s*लाइव/i.test(lower)) {
    const liveOnes = allDbMatches.filter((m) => m.status === 'LIVE' || m.status === 'INNINGS_BREAK');
    const answerText =
      liveOnes.length === 0
        ? replyLanguage === 'te'
          ? 'ప్రస్తుతం ఏ మ్యాచ్ లైవ్‌లో లేదు. తర్వాతి మ్యాచ్‌ల షెడ్యూల్ అడగవచ్చు.'
          : 'There are no matches live right now. You can ask for upcoming fixtures or recent results.'
        : liveOnes
            .map((m) => {
              const lastInn = m.innings[m.innings.length - 1];
              const score = lastInn ? `${lastInn.battingTeam} ${lastInn.runs}/${lastInn.wickets} (${formatOvers(lastInn.legalBalls)} ov)` : 'starting soon';
              return `${m.title}: ${score}`;
            })
            .join('. ');
    return {
      transcript,
      detectedLanguage,
      replyLanguage,
      answerText:
        liveOnes.length > 0 && replyLanguage === 'en'
          ? `${liveOnes.length} match${liveOnes.length === 1 ? ' is' : 'es are'} currently live. ${answerText}.`
          : answerText,
      grandparentMode,
      matchId: liveOnes[0]?.id ?? params.matchId,
      toolUsed: 'live_matches_overview',
      verifiedData: { liveCount: liveOnes.length },
      ttsLangCode: TTS_LOCALE_MAP[replyLanguage],
      provider: 'db_grounded',
    };
  }

  // 2. GLOBAL UPCOMING / NEXT MATCH SCHEDULE
  if (/(upcoming|next\s+match|schedule|when\s+is.*playing|tomorrow.*match|తర్వాతి\s*మ్యాచ్|अगला\s*मैच)/i.test(lower)) {
    const upcoming = allDbMatches
      .filter((m) => m.status === 'UPCOMING')
      .sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime());
    const teamFiltered = upcoming.filter(
      (m) =>
        matchesTeamWord(lower, m.teamAName, m.teamAShort) ||
        matchesTeamWord(lower, m.teamBName, m.teamBShort)
    );
    const list = (teamFiltered.length > 0 ? teamFiltered : upcoming).slice(0, 3);
    const answerText =
      list.length === 0
        ? 'No upcoming scheduled matches were found in the database.'
        : `Next upcoming match${list.length > 1 ? 'es' : ''}: ${list
            .map((m) => `${m.title} at ${m.venue} (${m.scheduledAt.toUTCString().slice(0, 22)} GMT)`)
            .join('; ')}.`;
    return {
      transcript,
      detectedLanguage,
      replyLanguage,
      answerText,
      grandparentMode,
      matchId: list[0]?.id ?? params.matchId,
      toolUsed: 'upcoming_schedule',
      verifiedData: { count: list.length },
      ttsLangCode: TTS_LOCALE_MAP[replyLanguage],
      provider: 'db_grounded',
    };
  }

  // 3. GLOBAL "WHO WON LAST MATCH" / TEAM RESULT QUERY
  const isResultQuery = /who\s*won|winner|last\s*match\s*result|match\s*result|result\b|won\s+the\s+match|గెలిచింది|कौन\s*जीता/i.test(lower);
  if (isResultQuery) {
    const completed = allDbMatches.filter((m) => m.status === 'COMPLETED' && m.resultSummary);
    const pairFiltered = completed.filter(
      (m) =>
        matchesTeamWord(lower, m.teamAName, m.teamAShort) &&
        matchesTeamWord(lower, m.teamBName, m.teamBShort)
    );
    const singleFiltered = completed.filter(
      (m) =>
        matchesTeamWord(lower, m.teamAName, m.teamAShort) ||
        matchesTeamWord(lower, m.teamBName, m.teamBShort)
    );
    const target = pairFiltered[0] ?? singleFiltered[0] ?? completed[0];
    if (target) {
      const scoreParts = target.innings
        .map((i) => `${i.battingTeam} ${i.runs}/${i.wickets} (${formatOvers(i.legalBalls)})`)
        .join(' vs ');
      const answerText = `${target.title}: ${target.resultSummary}.${scoreParts ? ` Scores: ${scoreParts}.` : ''}`;
      return {
        transcript,
        detectedLanguage,
        replyLanguage,
        answerText,
        grandparentMode,
        matchId: target.id,
        toolUsed: 'match_result',
        verifiedData: { matchId: target.id, result: target.resultSummary },
        ttsLangCode: TTS_LOCALE_MAP[replyLanguage],
        provider: 'db_grounded',
      };
    }
  }

  // 4. GLOBAL RECORDS ("who has highest score", "most sixes", "best bowling") when no specific team is mentioned
  const mentionsAnyTeam = allDbMatches.some(
    (m) =>
      matchesTeamWord(lower, m.teamAName, m.teamAShort) ||
      matchesTeamWord(lower, m.teamBName, m.teamBShort)
  );
  if (
    !mentionsAnyTeam &&
    /highest\s*score|top\s*scorer|most\s*runs|most\s*sixes|best\s*bowling|record/i.test(lower)
  ) {
    let bestBat: { player: string; runs: number; balls: number; sixes: number; matchTitle: string; format: string } | null = null;
    let bestBowl: { player: string; wickets: number; runs: number; overs: string; matchTitle: string } | null = null;
    for (const m of allDbMatches) {
      const scs = Array.isArray(m.externalScorecard)
        ? (m.externalScorecard as unknown as ExternalInningsScorecard[])
        : [];
      for (const sc of scs) {
        for (const b of sc.batters ?? []) {
          if (!bestBat || b.runs > bestBat.runs) {
            bestBat = { player: b.name, runs: b.runs, balls: b.balls, sixes: b.sixes, matchTitle: m.title, format: m.format };
          }
        }
        for (const bw of sc.bowlers ?? []) {
          if (!bestBowl || bw.wickets > bestBowl.wickets || (bw.wickets === bestBowl.wickets && bw.runsConceded < bestBowl.runs)) {
            bestBowl = { player: bw.name, wickets: bw.wickets, runs: bw.runsConceded, overs: bw.overs, matchTitle: m.title };
          }
        }
      }
    }
    if (/bowling|wicket/i.test(lower) && bestBowl) {
      return {
        transcript,
        detectedLanguage,
        replyLanguage,
        answerText: `Best bowling figure across synced matches is ${bestBowl.player} with ${bestBowl.wickets}/${bestBowl.runs} in ${bestBowl.overs} overs (${bestBowl.matchTitle}).`,
        grandparentMode,
        matchId: params.matchId,
        toolUsed: 'records_best_bowling',
        verifiedData: { bestBowl },
        ttsLangCode: TTS_LOCALE_MAP[replyLanguage],
        provider: 'db_grounded',
      };
    }
    if (bestBat) {
      return {
        transcript,
        detectedLanguage,
        replyLanguage,
        answerText: `Highest individual score across all synced matches is ${bestBat.player} with ${bestBat.runs} runs off ${bestBat.balls} balls (${bestBat.sixes} sixes) in ${bestBat.matchTitle} (${bestBat.format}).`,
        grandparentMode,
        matchId: params.matchId,
        toolUsed: 'records_highest_score',
        verifiedData: { bestBat },
        ttsLangCode: TTS_LOCALE_MAP[replyLanguage],
        provider: 'db_grounded',
      };
    }
  }

  // 5. CROSS-MATCH PLAYER SEARCH ("Abhishek Sharma score entha?", "Ishan Kishan runs", etc.)
  if (allDbMatches.some((m) => Array.isArray(m.externalScorecard))) {
    let foundName: string | null = null;
    let totalRuns = 0;
    let totalBalls = 0;
    let totalWkts = 0;
    let matchCount = 0;
    let latestInfo: {
      matchId: string;
      title: string;
      result: string | null;
      bat?: { runs: number; balls: number; fours: number; sixes: number; sr: number };
      bowl?: { wickets: number; runs: number; overs: string; econ: number };
    } | null = null;

    for (const m of allDbMatches) {
      const scs = Array.isArray(m.externalScorecard)
        ? (m.externalScorecard as unknown as ExternalInningsScorecard[])
        : [];
      let mBat = null;
      let mBowl = null;
      for (const sc of scs) {
        for (const b of sc.batters ?? []) {
          const bn = b.name.toLowerCase();
          if (bn.length >= 5 && lower.includes(bn)) {
            foundName = b.name;
            mBat = { runs: b.runs, balls: b.balls, fours: b.fours, sixes: b.sixes, sr: b.strikeRate };
          }
        }
        for (const bw of sc.bowlers ?? []) {
          const bwn = bw.name.toLowerCase();
          if (bwn.length >= 5 && lower.includes(bwn)) {
            foundName = bw.name;
            mBowl = { wickets: bw.wickets, runs: bw.runsConceded, overs: bw.overs, econ: bw.economy };
          }
        }
      }
      if (mBat || mBowl) {
        matchCount += 1;
        if (mBat) {
          totalRuns += mBat.runs;
          totalBalls += mBat.balls;
        }
        if (mBowl) {
          totalWkts += mBowl.wickets;
        }
        if (!latestInfo) {
          latestInfo = { matchId: m.id, title: m.title, result: m.resultSummary, bat: mBat ?? undefined, bowl: mBowl ?? undefined };
        }
      }
    }

    if (foundName && latestInfo) {
      const parts: string[] = [];
      if (latestInfo.bat) {
        parts.push(
          replyLanguage === 'te'
            ? `${foundName} ${latestInfo.title} మ్యాచ్‌లో ${latestInfo.bat.runs} పరుగులు (${latestInfo.bat.balls} బంతులు) చేశారు`
            : `${foundName} scored ${latestInfo.bat.runs} runs off ${latestInfo.bat.balls} balls (${latestInfo.bat.fours} fours, ${latestInfo.bat.sixes} sixes) in ${latestInfo.title}`
        );
      }
      if (latestInfo.bowl) {
        parts.push(
          replyLanguage === 'te'
            ? `బౌలింగ్‌లో ${latestInfo.bowl.wickets} వికెట్లు (${latestInfo.bowl.runs} పరుగులు, ${latestInfo.bowl.overs} ఓవర్లు)`
            : `and took ${latestInfo.bowl.wickets}/${latestInfo.bowl.runs} in ${latestInfo.bowl.overs} overs`
        );
      }
      const totalSuffix =
        matchCount > 1
          ? replyLanguage === 'te'
            ? `. మొత్తం ${matchCount} మ్యాచ్‌లలో ${totalRuns} పరుగులు, ${totalWkts} వికెట్లు.`
            : `. Across ${matchCount} synced matches: ${totalRuns} runs (${totalBalls} balls) and ${totalWkts} wicket${totalWkts === 1 ? '' : 's'}.`
          : '.';
      const resultSuffix = latestInfo.result ? ` (${latestInfo.result})` : '';

      return {
        transcript,
        detectedLanguage,
        replyLanguage,
        answerText: `${parts.join(' ')}${totalSuffix}${resultSuffix}`,
        grandparentMode,
        matchId: latestInfo.matchId,
        toolUsed: 'cross_match_player_lookup',
        verifiedData: { player: foundName, matchCount, totalRuns, totalWkts, latest: latestInfo },
        ttsLangCode: TTS_LOCALE_MAP[replyLanguage],
        provider: 'db_grounded',
      };
    }
  }

  const resolved = await resolveMatchByMention(transcript, params.matchId || 'demo');
  const match = await prisma.match.findUnique({ where: { id: resolved.matchId } });

  if (!match) {
    return {
      transcript,
      detectedLanguage,
      replyLanguage,
      answerText:
        replyLanguage === 'te'
          ? 'మీరు ఏ మ్యాచ్ స్కోర్ తెలుసుకోవాలనుకుంటున్నారు? ప్రస్తుతం ఉన్న మ్యాచ్‌లో జట్టు పేరు చెప్పండి.'
          : 'Which match do you mean? Please name a team currently playing or recently completed.',
      grandparentMode,
      matchId: params.matchId,
      toolUsed: 'match_lookup',
      verifiedData: {},
      ttsLangCode: TTS_LOCALE_MAP[replyLanguage],
      provider: 'db_grounded',
    };
  }

  if (match.status === 'UPCOMING') {
    const msg =
      replyLanguage === 'te'
        ? `${match.teamAName} మరియు ${match.teamBName} మ్యాచ్ ఇంకా ప్రారంభం కాలేదు.`
        : replyLanguage === 'hi' || replyLanguage === 'hinglish'
          ? `${match.teamAName} और ${match.teamBName} का मैच अभी शुरू नहीं हुआ है।`
          : `${match.teamAName} vs ${match.teamBName} has not started yet.`;
    return {
      transcript,
      detectedLanguage,
      replyLanguage,
      answerText: msg,
      grandparentMode,
      matchId: match.id,
      toolUsed: 'match_summary',
      verifiedData: { status: match.status },
      ttsLangCode: TTS_LOCALE_MAP[replyLanguage],
      provider: 'db_grounded',
    };
  }

  const inningsRows = await prisma.innings.findMany({
    where: { matchId: match.id, cycleNumber: match.cycleNumber },
    orderBy: { inningsNumber: 'asc' },
  });
  const balls = await prisma.ball.findMany({
    where: { matchId: match.id, cycleNumber: match.cycleNumber },
    orderBy: { seq: 'asc' },
  });

  const activeInn = inningsRows[inningsRows.length - 1];
  if (!activeInn || (balls.length === 0 && activeInn.runs === 0 && activeInn.wickets === 0)) {
    return {
      transcript,
      detectedLanguage,
      replyLanguage,
      answerText: REFUSAL_MESSAGE,
      grandparentMode,
      matchId: match.id,
      toolUsed: 'unanswerable',
      verifiedData: {},
      ttsLangCode: TTS_LOCALE_MAP[replyLanguage],
      provider: 'db_grounded',
    };
  }

  const cards = buildScorecardsForMatch(match.externalScorecard, inningsRows, balls);
  const scorecard = cards[cards.length - 1];

  // Ask the grounded DB engine first
  const askRes = await askMatchQuestion(match.id, transcript);

  let answerText = '';
  let provider = askRes.provider;

  if (askRes.toolUsed === 'team_score' || askRes.toolUsed === 'match_summary' || askRes.toolUsed === 'required_run_rate') {
    const wc = computeWhatChanged(scorecard, match.target);
    const striker = scorecard.batters.find((b) => b.name === activeInn.strikerName);
    answerText = buildMultilingualScoreReply(replyLanguage, grandparentMode, {
      teamName: scorecard.battingTeam,
      runs: scorecard.runs,
      wickets: scorecard.wickets,
      overs: scorecard.overs,
      completedOvers: Math.floor(scorecard.legalBalls / 6),
      runRate: scorecard.runRate,
      target: match.target,
      requiredRunRate: wc.requiredRunRate,
      runsNeeded: wc.runsNeeded ?? null,
      ballsRemaining: wc.ballsRemaining ?? null,
      strikerName: activeInn.strikerName,
      strikerRuns: striker?.runs ?? 0,
      strikerBalls: striker?.balls ?? 0,
      status: match.status,
    });
  } else {
    answerText = localizeVerifiedAnswer(
      replyLanguage,
      askRes.toolUsed,
      askRes.verifiedData,
      askRes.answer,
      grandparentMode
    );
  }

  // If AI provider is configured and user asked in a non-English language with complex phrasing,
  // allow natural translation ONLY preserving every verified number and player name.
  if (replyLanguage !== 'en' && askRes.toolUsed !== 'unanswerable') {
    const aiTranslated = await generateWithAI({
      systemPrompt: `Translate/adapt the cricket answer into natural spoken ${
        replyLanguage === 'te'
          ? 'Telugu'
          : replyLanguage === 'hi'
            ? 'Hindi'
            : replyLanguage === 'ta'
              ? 'Tamil'
              : replyLanguage === 'kn'
                ? 'Kannada'
                : 'Hinglish'
      }. ${
        grandparentMode
          ? 'Use very simple, warm everyday words suitable for an elderly fan (avoid jargon like strike rate, economy, RRR).'
          : ''
      } Keep ALL player names accurate and NEVER alter or invent any number.`,
      userPrompt: JSON.stringify({
        englishFact: askRes.answer,
        draftLocalized: answerText,
        verifiedNumbers: JSON.stringify(askRes.verifiedData).match(/\d+(?:\.\d+)?/g) ?? [],
      }),
      temperature: 0.15,
      maxTokens: 160,
      timeoutMs: 3000,
    });

    if (aiTranslated) {
      const allowedNums = new Set((JSON.stringify(askRes.verifiedData) + ' ' + askRes.answer + ' ' + answerText).match(/\d+(?:\.\d+)?/g) ?? []);
      const gotNums = aiTranslated.text.match(/\d+(?:\.\d+)?/g) ?? [];
      if (gotNums.every((n) => allowedNums.has(n))) {
        answerText = aiTranslated.text;
        provider = aiTranslated.provider;
      }
    }
  }

  return {
    transcript,
    detectedLanguage,
    replyLanguage,
    answerText,
    grandparentMode,
    matchId: match.id,
    toolUsed: askRes.toolUsed,
    verifiedData: askRes.verifiedData,
    ttsLangCode: TTS_LOCALE_MAP[replyLanguage],
    provider,
  };
}

export async function transcribeUploadedAudio(buffer: Buffer, mimeType: string, hintLang?: string) {
  return transcribeAudioWithGemini(buffer, mimeType, hintLang);
}
