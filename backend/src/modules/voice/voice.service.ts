import { getPrisma } from '../../database/prisma.js';
import { askMatchQuestion, REFUSAL_MESSAGE } from '../ai/askMatch.service.js';
import { generateWithAI, transcribeAudioWithGemini } from '../ai/aiProvider.js';
import { computeInningsScorecard, computeWhatChanged } from '../matches/cricketEngine.js';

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

export async function resolveMatchByMention(transcript: string, fallbackMatchId = 'demo'): Promise<{
  matchId: string;
  ambiguous: boolean;
  message?: string;
}> {
  const prisma = getPrisma();
  const matches = await prisma.match.findMany({ orderBy: { scheduledAt: 'asc' } });
  const lower = transcript.toLowerCase();

  // Check explicit team pairs first
  for (const m of matches) {
    const aHit = lower.includes(m.teamAName.toLowerCase()) || lower.includes(m.teamAShort.toLowerCase());
    const bHit = lower.includes(m.teamBName.toLowerCase()) || lower.includes(m.teamBShort.toLowerCase());
    if (aHit && bHit) {
      return { matchId: m.id, ambiguous: false };
    }
  }

  // Check single team mention (e.g. "India")
  const teamHits = matches.filter(
    (m) => lower.includes(m.teamAName.toLowerCase()) || lower.includes(m.teamBName.toLowerCase())
  );
  if (teamHits.length === 1) {
    return { matchId: teamHits[0].id, ambiguous: false };
  }
  const liveMatch = teamHits.find((m) => m.status === 'LIVE');
  if (liveMatch) {
    return { matchId: liveMatch.id, ambiguous: false };
  }

  return { matchId: fallbackMatchId, ambiguous: false };
}

export async function handleVoiceQuery(params: {
  matchId: string;
  transcript: string;
  preferredLanguage?: string;
  grandparentMode?: boolean;
}): Promise<VoiceQueryResult> {
  const transcript = params.transcript.trim();
  const detectedLanguage = detectLanguageFromText(transcript);
  const replyLanguage: SupportedVoiceLang =
    params.preferredLanguage && params.preferredLanguage !== 'auto'
      ? (params.preferredLanguage as SupportedVoiceLang)
      : detectedLanguage;
  const grandparentMode = Boolean(params.grandparentMode);

  const resolved = await resolveMatchByMention(transcript, params.matchId || 'demo');
  const prisma = getPrisma();
  const match = await prisma.match.findUnique({ where: { id: resolved.matchId } });

  if (!match) {
    return {
      transcript,
      detectedLanguage,
      replyLanguage,
      answerText:
        replyLanguage === 'te'
          ? 'మీరు ఏ మ్యాచ్ స్కోర్ తెలుసుకోవాలనుకుంటున్నారు? ప్రస్తుతం ఇండియా vs శ్రీలంక మ్యాచ్ లైవ్‌లో ఉంది.'
          : 'Which match do you mean? India vs Sri Lanka is currently live.',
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
  if (!activeInn || balls.length === 0) {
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

  const scorecard = computeInningsScorecard(
    balls.filter((b) => b.innings === activeInn.inningsNumber),
    activeInn.inningsNumber,
    activeInn.battingTeam,
    activeInn.bowlingTeam
  );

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
