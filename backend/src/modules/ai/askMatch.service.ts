import { getPrisma } from '../../database/prisma.js';
import { AppError } from '../../middleware/errorHandler.js';
import { buildScorecardsForMatch, computeWhatChanged, formatBallBadge } from '../matches/cricketEngine.js';
import { hydrateCricbuzzMatchIfNeeded } from '../sync/realFeedSync.service.js';
import { generateWithAI } from './aiProvider.js';

export const REFUSAL_MESSAGE = "I don't have enough verified match data to answer that accurately.";

export type AskToolName =
  | 'top_scorer'
  | 'highest_strike_rate'
  | 'most_wickets'
  | 'best_economy'
  | 'team_score'
  | 'boundaries'
  | 'over_by_over'
  | 'partnerships'
  | 'recent_deliveries'
  | 'required_run_rate'
  | 'player_lookup'
  | 'match_summary'
  | 'explain_ball'
  | 'unanswerable';

export interface AskMatchResult {
  answer: string;
  toolUsed: AskToolName;
  grounded: boolean;
  verifiedData: Record<string, unknown>;
  provider: string;
}

const UNSUPPORTED_TOPIC_PATTERNS = [
  /weather|rain\s+forecast|temperature|humidity/i,
  /ticket\s+price|tickets|stadium\s+gate|parking/i,
  /career\s+average|test\s+career|ipl\s+salary|net\s+worth|wife|birthday|age/i,
  /pitch\s+moisture|grass\s+length|umpire\s+home|toss\s+coin\s+weight/i,
  /world\s+cup\s+1983|2011\s+final|historical\s+head\s+to\s+head/i,
  /who\s+will\s+win\s+guaranteed|predict\s+exact\s+final\s+score|betting\s+odds/i,
];

const MULTILINGUAL_PLAYER_ALIASES: Record<string, string[]> = {
  'Virat Kohli': ['కోహ్లీ', 'విరాట్', 'कोहली', 'विराट', 'கோலி', 'ಕೊಹ್ಲಿ'],
  'Rohit Sharma': ['రోహిత్', 'శర్మ', 'रोहित', 'ரோகித்', 'ರೋಹಿತ್'],
  'Yashasvi Jaiswal': ['జైస్వాల్', 'యశస్వి', 'जायसवाल'],
  'Suryakumar Yadav': ['సూర్యకుమార్', 'సూర్య', 'सूर्यकुमार'],
  'Jasprit Bumrah': ['బుమ్రా', 'జస్ప్రీత్', 'बुमराह', 'பும்ரா', 'ಬುಮ್ರಾ'],
  'Hardik Pandya': ['హార్దిక్', 'పాండ్యా', 'हार्दिक'],
  'Wanindu Hasaranga': ['హసరంగ', 'हसरंगा'],
  'Pathum Nissanka': ['నిస్సాంక', 'निसांका'],
};

function classifyQuestion(question: string, playerNames: string[]): { tool: AskToolName; playerName?: string; oversCount?: number } {
  const q = question.toLowerCase();

  if (UNSUPPORTED_TOPIC_PATTERNS.some((rx) => rx.test(q))) {
    return { tool: 'unanswerable' };
  }

  // Check explicit player name mention (English + Telugu/Hindi/Tamil/Kannada aliases)
  for (const name of playerNames) {
    const parts = name.toLowerCase().split(/\s+/);
    const lastName = parts[parts.length - 1];
    const aliases = MULTILINGUAL_PLAYER_ALIASES[name] ?? [];
    const aliasHit = aliases.some((a) => question.includes(a));
    if (aliasHit || q.includes(name.toLowerCase()) || (lastName.length >= 4 && q.includes(lastName))) {
      if (!q.includes('top scorer') && !q.includes('best strike') && !q.includes('most wicket') && !q.includes('best economy')) {
        return { tool: 'player_lookup', playerName: name };
      }
    }
  }

  if (/top\s*scorer|most\s*runs|leading\s*scorer|highest\s*runs|highest\s*score|who\s*scored\s*most|ఎవరు\s*ఎక్కువ\s*పరుగులు|सबसे\s*ज्यादा\s*रन/i.test(q)) {
    return { tool: 'top_scorer' };
  }
  if (/strike\s*rate|fastest\s*scorer|highest\s*sr|best\s*sr/i.test(q)) {
    return { tool: 'highest_strike_rate' };
  }
  if (/best\s*economy|lowest\s*economy|most\s*economical|tightest\s*bowler/i.test(q)) {
    return { tool: 'best_economy' };
  }
  if (/most\s*wickets|leading\s*wicket|top\s*bowler|last\s*wicket|who\s*took\s*wicket|how\s*many\s*wickets|wickets\s*have\s*fallen|వికెట్లు|विकेट|விக்கெட்|ವಿಕೆಟ್/i.test(q)) {
    return { tool: 'most_wickets' };
  }
  if (/required\s*run\s*rate|rrr|runs?\s*needed|how\s*many\s*to\s*win|target|గెలవాలంటే|जीतने\s*के\s*लिए/i.test(q)) {
    return { tool: 'required_run_rate' };
  }
  if (/six(es)?|four(s)?|boundar(y|ies)|సిక్స్|छक्के|चौके/i.test(q)) {
    return { tool: 'boundaries' };
  }
  if (/last\s*(three|3|five|5|two|2)\s*overs?|over\s*by\s*over|previous\s*over|recent\s*overs?|last\s*over/i.test(q)) {
    const numMatch = q.match(/last\s*(three|3|five|5|two|2)/i);
    const mapNum: Record<string, number> = { two: 2, '2': 2, three: 3, '3': 3, five: 5, '5': 5 };
    return { tool: 'over_by_over', oversCount: numMatch ? (mapNum[numMatch[1].toLowerCase()] ?? 3) : 3 };
  }
  if (/partnership|stand|batting\s*together/i.test(q)) {
    return { tool: 'partnerships' };
  }
  if (/recent\s*deliver|last\s*ball|recent\s*balls|what\s*just\s*happened|next\s*over\s*bowler|பந்து\s*வீசுவார்/i.test(q)) {
    return { tool: 'recent_deliveries' };
  }
  if (/who\s*won|winner|result|match\s*result|last\s*match|won\s*by|how\s*did.*end/i.test(q)) {
    return { tool: 'match_summary' };
  }
  if (/score|runs|overs|current\s*match|status|summary|recap|entha|cheppu|kitna|स्कोर|స్కోర్|పరుగులు|रन|ரன்கள்|ರನ್/i.test(q)) {
    return { tool: 'team_score' };
  }

  return { tool: 'unanswerable' };
}

export async function askMatchQuestion(matchId: string, question: string): Promise<AskMatchResult> {
  const trimmed = question.trim();
  if (!trimmed) {
    throw new AppError(400, 'Question is required', 'VALIDATION_ERROR');
  }

  const prisma = getPrisma();
  let match = await prisma.match.findUnique({ where: { id: matchId } });
  if (!match) {
    throw new AppError(404, 'Match not found', 'MATCH_NOT_FOUND');
  }

  if (match.id.startsWith('live-cricbuzz-') && !match.externalScorecard && match.status !== 'UPCOMING') {
    await hydrateCricbuzzMatchIfNeeded(match.id);
    match = (await prisma.match.findUnique({ where: { id: matchId } })) ?? match;
  }

  if (match.status === 'UPCOMING') {
    return {
      answer: `${match.teamAName} vs ${match.teamBName} has not started yet. Scheduled for ${match.scheduledAt.toUTCString()} at ${match.venue}.`,
      toolUsed: 'match_summary',
      grounded: true,
      verifiedData: {
        status: match.status,
        scheduledAt: match.scheduledAt,
        venue: match.venue,
      },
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

  const scorecards = buildScorecardsForMatch(match.externalScorecard, inningsRows, balls);

  if (inningsRows.length === 0 || (balls.length === 0 && scorecards.every((c) => c.runs === 0 && c.wickets === 0))) {
    return {
      answer: REFUSAL_MESSAGE,
      toolUsed: 'unanswerable',
      grounded: true,
      verifiedData: {},
      provider: 'db_grounded',
    };
  }

  const activeCard = scorecards[scorecards.length - 1];
  const allBatters = scorecards.flatMap((c) => c.batters);
  const allBowlers = scorecards.flatMap((c) => c.bowlers);
  const playerNames = Array.from(new Set([...allBatters.map((b) => b.name), ...allBowlers.map((b) => b.name)]));

  const intent = classifyQuestion(trimmed, playerNames);
  if (intent.tool === 'unanswerable') {
    return {
      answer: REFUSAL_MESSAGE,
      toolUsed: 'unanswerable',
      grounded: true,
      verifiedData: {},
      provider: 'db_grounded',
    };
  }

  let deterministicAnswer = '';
  let verifiedData: Record<string, unknown> = {};

  switch (intent.tool) {
    case 'top_scorer': {
      const sorted = [...allBatters].sort((a, b) => b.runs - a.runs || a.balls - b.balls);
      const top = sorted[0];
      if (!top) {
        return { answer: REFUSAL_MESSAGE, toolUsed: 'unanswerable', grounded: true, verifiedData: {}, provider: 'db_grounded' };
      }
      verifiedData = { topScorer: top, leaderboard: sorted.slice(0, 3) };
      deterministicAnswer = `${top.name} is the top scorer with ${top.runs} runs off ${top.balls} balls (SR ${top.strikeRate}, ${top.fours} ${top.fours === 1 ? 'four' : 'fours'}, ${top.sixes} ${top.sixes === 1 ? 'six' : 'sixes'}).`;
      break;
    }

    case 'highest_strike_rate': {
      const qualified = allBatters.filter((b) => b.balls >= 3);
      const pool = qualified.length > 0 ? qualified : allBatters.filter((b) => b.balls > 0);
      const sorted = [...pool].sort((a, b) => b.strikeRate - a.strikeRate || b.runs - a.runs);
      const top = sorted[0];
      if (!top) {
        return { answer: REFUSAL_MESSAGE, toolUsed: 'unanswerable', grounded: true, verifiedData: {}, provider: 'db_grounded' };
      }
      verifiedData = { highestStrikeRate: top, runnersUp: sorted.slice(0, 3) };
      deterministicAnswer = `${top.name} has the highest strike rate at ${top.strikeRate} (${top.runs} runs from ${top.balls} balls).`;
      break;
    }

    case 'best_economy': {
      const qualified = allBowlers.filter((b) => b.legalBalls >= 6);
      const pool = qualified.length > 0 ? qualified : allBowlers.filter((b) => b.legalBalls > 0);
      const sorted = [...pool].sort((a, b) => a.economy - b.economy || b.wickets - a.wickets);
      const best = sorted[0];
      if (!best) {
        return { answer: REFUSAL_MESSAGE, toolUsed: 'unanswerable', grounded: true, verifiedData: {}, provider: 'db_grounded' };
      }
      verifiedData = { bestEconomyBowler: best, bowlers: sorted.slice(0, 3) };
      deterministicAnswer = `${best.name} has the best economy rate at ${best.economy} runs per over (${best.overs} overs, ${best.runsConceded} runs, ${best.wickets} wicket${best.wickets === 1 ? '' : 's'}).`;
      break;
    }

    case 'most_wickets': {
      const totalWickets = scorecards.reduce((s, c) => s + c.wickets, 0);
      const sorted = [...allBowlers].sort((a, b) => b.wickets - a.wickets || a.economy - b.economy);
      const topBowler = sorted[0];
      const lastWicketBall = [...balls].reverse().find((b) => b.wicket) ?? null;
      verifiedData = {
        currentInningsWickets: activeCard.wickets,
        totalMatchWickets: totalWickets,
        topBowler,
        lastWicket: lastWicketBall
          ? {
              batsman: lastWicketBall.dismissedPlayer || lastWicketBall.batsman,
              bowler: lastWicketBall.bowler,
              dismissalType: lastWicketBall.dismissalType,
              over: `${lastWicketBall.over}.${lastWicketBall.ball}`,
            }
          : null,
      };
      deterministicAnswer = `${activeCard.wickets} wicket${activeCard.wickets === 1 ? '' : 's'} have fallen in the current innings (${totalWickets} total in the match). ${
        topBowler && topBowler.wickets > 0
          ? `${topBowler.name} leads the bowling with ${topBowler.wickets} wicket${topBowler.wickets === 1 ? '' : 's'} (${topBowler.overs} ov, ${topBowler.runsConceded} runs).`
          : 'No bowler has multiple wickets yet.'
      }${lastWicketBall ? ` The last wicket was ${lastWicketBall.dismissedPlayer || lastWicketBall.batsman} (${lastWicketBall.dismissalType}) by ${lastWicketBall.bowler}.` : ''}`;
      break;
    }

    case 'boundaries': {
      const totalFours = scorecards.reduce((s, c) => s + c.fours, 0);
      const totalSixes = scorecards.reduce((s, c) => s + c.sixes, 0);
      const totalBoundaryRuns = totalFours * 4 + totalSixes * 6;
      verifiedData = {
        currentInnings: { fours: activeCard.fours, sixes: activeCard.sixes, boundaryRuns: activeCard.boundaryRuns },
        matchTotal: { fours: totalFours, sixes: totalSixes, boundaryRuns: totalBoundaryRuns },
      };
      deterministicAnswer = `There have been ${activeCard.sixes} six${activeCard.sixes === 1 ? '' : 'es'} and ${activeCard.fours} four${activeCard.fours === 1 ? '' : 's'} in the current innings (${activeCard.boundaryRuns} runs from boundaries). Across the match: ${totalSixes} sixes and ${totalFours} fours (${totalBoundaryRuns} boundary runs).`;
      break;
    }

    case 'over_by_over': {
      const count = intent.oversCount ?? 3;
      const lastOvers = activeCard.overSummaries.slice(-count);
      if (lastOvers.length === 0) {
        return { answer: REFUSAL_MESSAGE, toolUsed: 'unanswerable', grounded: true, verifiedData: {}, provider: 'db_grounded' };
      }
      const runsInSpan = lastOvers.reduce((s, o) => s + o.runs, 0);
      const wicketsInSpan = lastOvers.reduce((s, o) => s + o.wickets, 0);
      verifiedData = { overs: lastOvers, runsInSpan, wicketsInSpan };
      const breakdown = lastOvers
        .map((o) => `Over ${o.overNumber}: ${o.runs} runs${o.wickets > 0 ? `, ${o.wickets} wkt` : ''}`)
        .join('; ');
      deterministicAnswer = `In the last ${lastOvers.length} over${lastOvers.length === 1 ? '' : 's'}, ${activeCard.battingTeam} scored ${runsInSpan} runs for ${wicketsInSpan} wicket${wicketsInSpan === 1 ? '' : 's'} (${breakdown}).`;
      break;
    }

    case 'partnerships': {
      const p = activeCard.currentPartnership;
      if (!p) {
        return { answer: REFUSAL_MESSAGE, toolUsed: 'unanswerable', grounded: true, verifiedData: {}, provider: 'db_grounded' };
      }
      const best = [...activeCard.partnerships].sort((a, b) => b.runs - a.runs)[0];
      verifiedData = { currentPartnership: p, bestPartnership: best, allPartnerships: activeCard.partnerships };
      deterministicAnswer = `The current partnership between ${p.batsman1} and ${p.batsman2} is ${p.runs} runs off ${p.balls} balls. The highest stand of the innings is ${best.runs} runs (${best.batsman1} & ${best.batsman2}).`;
      break;
    }

    case 'required_run_rate': {
      const wc = computeWhatChanged(activeCard, match.target);
      verifiedData = {
        target: match.target,
        currentScore: `${activeCard.runs}/${activeCard.wickets}`,
        overs: activeCard.overs,
        currentRunRate: activeCard.runRate,
        requiredRunRate: wc.requiredRunRate,
        runsNeeded: wc.runsNeeded,
        ballsRemaining: wc.ballsRemaining,
      };
      if (!match.target || wc.requiredRunRate === null) {
        deterministicAnswer = `${activeCard.battingTeam} is batting first in Innings ${activeCard.inningsNumber} at ${activeCard.runs}/${activeCard.wickets} (${activeCard.overs} overs), so there is no target or required run rate yet. Current run rate is ${activeCard.runRate}.`;
      } else {
        deterministicAnswer = `${activeCard.battingTeam} needs ${wc.runsNeeded} runs from ${wc.ballsRemaining} balls to chase ${match.target}. The current required run rate is ${wc.requiredRunRate} (current run rate: ${activeCard.runRate}).`;
      }
      break;
    }

    case 'player_lookup': {
      const targetName = intent.playerName!;
      const bat = allBatters.find((b) => b.name === targetName);
      const bowl = allBowlers.find((b) => b.name === targetName);
      verifiedData = { player: targetName, batting: bat ?? null, bowling: bowl ?? null };
      const parts: string[] = [];
      if (bat && (bat.balls > 0 || bat.isOut)) {
        parts.push(
          `${bat.name} scored ${bat.runs} runs off ${bat.balls} balls (${bat.fours} fours, ${bat.sixes} sixes, SR ${bat.strikeRate})${bat.isOut ? ` — out (${bat.dismissalType})` : ' — not out'}`
        );
      }
      if (bowl && bowl.legalBalls > 0) {
        parts.push(
          `with the ball: ${bowl.wickets} wicket${bowl.wickets === 1 ? '' : 's'} for ${bowl.runsConceded} runs in ${bowl.overs} overs (economy ${bowl.economy})`
        );
      }
      if (parts.length === 0) {
        deterministicAnswer = `${targetName} is in the squad for this match, with 0 balls faced or bowled so far.`;
      } else {
        deterministicAnswer = `${parts.join('; ')}.`;
      }
      break;
    }

    case 'recent_deliveries': {
      const latest = activeCard.recentBalls.slice(0, 6);
      if (latest.length === 0) {
        return { answer: REFUSAL_MESSAGE, toolUsed: 'unanswerable', grounded: true, verifiedData: {}, provider: 'db_grounded' };
      }
      const innState = inningsRows[inningsRows.length - 1];
      verifiedData = { recentBalls: latest, currentBowler: innState.currentBowler };
      const seqStr = latest
        .map((b) => `${b.over}.${b.ball} (${formatBallBadge(b)})`)
        .join(', ');
      deterministicAnswer = `Most recent deliveries: ${seqStr}. Current bowler is ${innState.currentBowler}.`;
      break;
    }

    case 'team_score':
    case 'match_summary':
    default: {
      const innState = inningsRows[inningsRows.length - 1];
      const striker = activeCard.batters.find((b) => b.name === innState.strikerName);
      const nonStriker = activeCard.batters.find((b) => b.name === innState.nonStrikerName);
      verifiedData = {
        matchTitle: match.title,
        status: match.status,
        innings: activeCard.inningsNumber,
        battingTeam: activeCard.battingTeam,
        runs: activeCard.runs,
        wickets: activeCard.wickets,
        overs: activeCard.overs,
        runRate: activeCard.runRate,
        target: match.target,
        striker: striker ?? { name: innState.strikerName, runs: 0, balls: 0 },
        nonStriker: nonStriker ?? { name: innState.nonStrikerName, runs: 0, balls: 0 },
        currentBowler: innState.currentBowler,
      };
      deterministicAnswer = match.status === 'COMPLETED' && match.resultSummary
        ? `${match.title} — Result: ${match.resultSummary}. ${activeCard.battingTeam} finished at ${activeCard.runs}/${activeCard.wickets} (${activeCard.overs} overs).`
        : `${activeCard.battingTeam} is ${activeCard.runs}/${activeCard.wickets} after ${activeCard.overs} overs (CRR ${activeCard.runRate})${
            match.target ? `, chasing ${match.target}` : ''
          }. At the crease: ${innState.strikerName} (${striker?.runs ?? 0}* off ${striker?.balls ?? 0}) & ${innState.nonStrikerName} (${nonStriker?.runs ?? 0}* off ${nonStriker?.balls ?? 0}).`;
      break;
    }
  }

  // Optionally polish phrasing with AI while verifying NO numbers are fabricated
  let finalAnswer = deterministicAnswer;
  let provider = 'db_grounded';

  const aiRes = await generateWithAI({
    systemPrompt:
      'You are Krikbuzz AI, a strict cricket statistician. Rephrase the verified facts clearly in 1-2 sentences. NEVER add any number, player, or stat not explicitly present in the verified JSON. If unsure, repeat the draft answer verbatim.',
    userPrompt: JSON.stringify({
      question: trimmed,
      draftAnswer: deterministicAnswer,
      verifiedData,
    }),
    temperature: 0.1,
    maxTokens: 160,
    timeoutMs: 3500,
  });

  if (aiRes) {
    // Grounding check: ensure every numeric token in AI response appears in verified JSON or draftAnswer
    const allowedNumbers = new Set(
      (JSON.stringify(verifiedData) + ' ' + deterministicAnswer).match(/\d+(?:\.\d+)?/g) ?? []
    );
    const responseNumbers = aiRes.text.match(/\d+(?:\.\d+)?/g) ?? [];
    const allNumbersVerified = responseNumbers.every((n) => allowedNumbers.has(n));
    if (allNumbersVerified) {
      finalAnswer = aiRes.text;
      provider = aiRes.provider;
    }
  }

  return {
    answer: finalAnswer,
    toolUsed: intent.tool,
    grounded: true,
    verifiedData,
    provider,
  };
}
