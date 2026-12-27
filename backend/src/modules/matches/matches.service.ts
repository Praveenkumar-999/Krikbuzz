import { getPrisma } from '../../database/prisma.js';
import { AppError } from '../../middleware/errorHandler.js';
import { generateWithAI } from '../ai/aiProvider.js';
import { generateNextBall } from '../simulator/ballSimulator.js';
import { hydrateCricbuzzMatchIfNeeded } from '../sync/realFeedSync.service.js';
import {
  buildScorecardsForMatch,
  computeCatchupSummary,
  computeWhatChanged,
  formatBallBadge,
  formatOvers,
} from './cricketEngine.js';

export async function listMatches() {
  const prisma = getPrisma();
  const matches = await prisma.match.findMany({
    orderBy: [{ status: 'asc' }, { scheduledAt: 'asc' }],
    include: {
      innings: {
        orderBy: { inningsNumber: 'asc' },
      },
      archives: {
        orderBy: { completedAt: 'desc' },
        take: 1,
      },
    },
  });

  // Put active LIVE matches first, then UPCOMING (soonest first), then COMPLETED (most recent first)
  const sorted = [...matches].sort((a, b) => {
    if (a.id === 'demo') return -1;
    if (b.id === 'demo') return 1;
    const rank: Record<string, number> = { LIVE: 0, INNINGS_BREAK: 1, UPCOMING: 2, COMPLETED: 3 };
    const rDiff = (rank[a.status] ?? 4) - (rank[b.status] ?? 4);
    if (rDiff !== 0) return rDiff;
    if (a.status === 'COMPLETED') {
      const tA = (a.completedAt ?? a.scheduledAt).getTime();
      const tB = (b.completedAt ?? b.scheduledAt).getTime();
      return tB - tA;
    }
    return a.scheduledAt.getTime() - b.scheduledAt.getTime();
  });

  return sorted.map((m) => {
    const activeInnings = m.innings.filter((i) => i.cycleNumber === m.cycleNumber);
    const currentInn = activeInnings[activeInnings.length - 1] ?? null;
    return {
      id: m.id,
      title: m.title,
      series: m.series,
      seriesId: m.seriesId,
      format: m.format,
      category: m.category,
      leagueBadge: m.leagueBadge,
      venue: m.venue,
      status: m.status,
      teamAName: m.teamAName,
      teamAShort: m.teamAShort,
      teamAColor: m.teamAColor,
      teamALogo: m.teamALogo,
      teamBName: m.teamBName,
      teamBShort: m.teamBShort,
      teamBColor: m.teamBColor,
      teamBLogo: m.teamBLogo,
      currentInnings: m.currentInnings,
      lastSeq: m.lastSeq,
      target: m.target,
      winner: m.winner,
      resultSummary: m.resultSummary,
      scheduledAt: m.scheduledAt,
      simulatorPaused: m.simulatorPaused,
      cycleNumber: m.cycleNumber,
      inningsSummary: activeInnings.map((i) => ({
        inningsNumber: i.inningsNumber,
        battingTeam: i.battingTeam,
        runs: i.runs,
        wickets: i.wickets,
        overs: formatOvers(i.legalBalls),
        runRate: i.legalBalls > 0 ? Number(((i.runs / i.legalBalls) * 6).toFixed(2)) : 0,
      })),
      liveScoreText: currentInn
        ? `${currentInn.runs}/${currentInn.wickets} (${formatOvers(currentInn.legalBalls)} ov)`
        : 'Starts soon',
      latestArchive: m.archives[0] ?? null,
    };
  });
}

export async function getMatchCentre(matchId: string) {
  const prisma = getPrisma();
  let match = await prisma.match.findUnique({
    where: { id: matchId },
    include: {
      archives: { orderBy: { completedAt: 'desc' }, take: 3 },
    },
  });
  if (!match) {
    throw new AppError(404, 'Match not found', 'MATCH_NOT_FOUND');
  }

  if (
    match.id.startsWith('live-cricbuzz-') &&
    (!match.externalScorecard || match.status === 'LIVE' || match.status === 'INNINGS_BREAK')
  ) {
    await hydrateCricbuzzMatchIfNeeded(match.id);
    match =
      (await prisma.match.findUnique({
        where: { id: matchId },
        include: { archives: { orderBy: { completedAt: 'desc' }, take: 3 } },
      })) ?? match;
  }

  const inningsRows = await prisma.innings.findMany({
    where: { matchId: match.id, cycleNumber: match.cycleNumber },
    orderBy: { inningsNumber: 'asc' },
  });

  const balls = await prisma.ball.findMany({
    where: { matchId: match.id, cycleNumber: match.cycleNumber },
    include: { aiCommentary: true },
    orderBy: { seq: 'asc' },
  });

  const scorecards = buildScorecardsForMatch(match.externalScorecard, inningsRows, balls);

  const activeInnRow = inningsRows[inningsRows.length - 1] ?? null;
  const activeScorecard = scorecards[scorecards.length - 1] ?? null;
  const whatChanged = activeScorecard
    ? computeWhatChanged(activeScorecard, match.target, activeInnRow?.maxOvers ?? 20)
    : null;

  // Catch-up capsule for late joiners
  let capsule = null;
  if (activeScorecard && (activeScorecard.overSummaries.length > 0 || activeScorecard.batters.length > 0)) {
    const lastFive = activeScorecard.overSummaries.slice(-5);
    const runs5 = lastFive.reduce((s, o) => s + o.runs, 0);
    const wkts5 = lastFive.reduce((s, o) => s + o.wickets, 0);
    const topBatter = [...activeScorecard.batters].sort((a, b) => b.runs - a.runs)[0] ?? null;
    const keyWickets = balls
      .filter((b) => b.wicket)
      .slice(-3)
      .map((b) => ({
        batsman: b.dismissedPlayer || b.batsman,
        bowler: b.bowler,
        dismissalType: b.dismissalType,
        over: `${b.over}.${b.ball}`,
      }));
    const bestOver = [...activeScorecard.overSummaries].sort((a, b) => b.runs - a.runs)[0] ?? null;

    capsule = {
      lastFiveOvers: {
        oversCount: lastFive.length,
        runs: runs5,
        wickets: wkts5,
        summary:
          lastFive.length > 0
            ? `Last ${lastFive.length} over${lastFive.length === 1 ? '' : 's'}: ${runs5} runs, ${wkts5} wicket${wkts5 === 1 ? '' : 's'}.`
            : match.resultSummary || `${activeScorecard.battingTeam}: ${activeScorecard.runs}/${activeScorecard.wickets} (${activeScorecard.overs} ov).`,
      },
      topScorer: topBatter,
      keyWickets,
      turningPoint: bestOver
        ? `Over ${bestOver.overNumber} produced ${bestOver.runs} runs${bestOver.wickets > 0 ? ` and ${bestOver.wickets} wicket` : ''}.`
        : match.resultSummary || 'Verified scorecard synced cleanly.',
      highlights: [
        `${activeScorecard.battingTeam} stands at ${activeScorecard.runs}/${activeScorecard.wickets} in ${activeScorecard.overs} overs.`,
        topBatter ? `${topBatter.name} leads with ${topBatter.runs} (${topBatter.balls}b).` : 'Innings underway.',
        `${activeScorecard.fours} fours and ${activeScorecard.sixes} sixes struck so far.`,
      ],
    };
  }

  return {
    match,
    activeInningsState: activeInnRow,
    scorecards,
    whatChanged,
    capsule,
    recentDeliveries: balls
      .slice(-30)
      .reverse()
      .map((b) => ({
        ...b,
        badge: formatBallBadge(b),
      })),
    archives: match.archives,
  };
}

export interface TeamStandingRow {
  team: string;
  short: string;
  category: string;
  logo: string;
  color: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
  pts: number;
  nrr: string;
}

export async function getMatchStandings(): Promise<TeamStandingRow[]> {
  const prisma = getPrisma();
  const matches = await prisma.match.findMany({
    include: {
      innings: {
        orderBy: [{ cycleNumber: 'asc' }, { inningsNumber: 'asc' }],
      },
      archives: true,
    },
  });

  type Accum = {
    team: string;
    short: string;
    category: string;
    logo: string;
    color: string;
    played: number;
    won: number;
    lost: number;
    tied: number;
    pts: number;
    runsFor: number;
    oversFor: number;
    runsAgainst: number;
    oversAgainst: number;
  };

  const teams = new Map<string, Accum>();
  const ensureTeam = (
    short: string,
    team: string,
    category: string,
    logo: string,
    color: string
  ): Accum => {
    const key = `${category}:${short}`;
    let entry = teams.get(key);
    if (!entry) {
      entry = {
        team,
        short,
        category,
        logo,
        color,
        played: 0,
        won: 0,
        lost: 0,
        tied: 0,
        pts: 0,
        runsFor: 0,
        oversFor: 0,
        runsAgainst: 0,
        oversAgainst: 0,
      };
      teams.set(key, entry);
    }
    return entry;
  };

  const seenCycles = new Set<string>();

  const recordCompletedFixture = (
    m: (typeof matches)[number],
    cycleNumber: number,
    winnerText: string | null,
    fallbackTeamAScore?: string,
    fallbackTeamBScore?: string
  ) => {
    const cycleKey = `${m.id}:${cycleNumber}`;
    if (seenCycles.has(cycleKey)) return;
    seenCycles.add(cycleKey);

    const teamA = ensureTeam(m.teamAShort, m.teamAName, m.category, m.teamALogo, m.teamAColor);
    const teamB = ensureTeam(m.teamBShort, m.teamBName, m.category, m.teamBLogo, m.teamBColor);

    teamA.played += 1;
    teamB.played += 1;

    const wLower = (winnerText ?? '').trim().toLowerCase();
    const isTie = wLower.includes('tie') || wLower.includes('draw');
    if (isTie) {
      teamA.tied += 1;
      teamB.tied += 1;
      teamA.pts += 1;
      teamB.pts += 1;
    } else if (
      wLower === m.teamAName.toLowerCase() ||
      wLower === m.teamAShort.toLowerCase() ||
      wLower.includes(m.teamAName.toLowerCase())
    ) {
      teamA.won += 1;
      teamA.pts += 2;
      teamB.lost += 1;
    } else if (
      wLower === m.teamBName.toLowerCase() ||
      wLower === m.teamBShort.toLowerCase() ||
      wLower.includes(m.teamBName.toLowerCase())
    ) {
      teamB.won += 1;
      teamB.pts += 2;
      teamA.lost += 1;
    }

    const cycleInnings = m.innings.filter((i) => i.cycleNumber === cycleNumber);
    if (cycleInnings.length > 0) {
      for (const inn of cycleInnings) {
        const effOvers = inn.wickets >= 10 ? inn.maxOvers : inn.legalBalls > 0 ? inn.legalBalls / 6 : 0;
        const batIsA =
          inn.battingTeam.toLowerCase() === m.teamAName.toLowerCase() ||
          inn.battingTeam.toLowerCase() === m.teamAShort.toLowerCase();
        const batEntry = batIsA ? teamA : teamB;
        const bowlEntry = batIsA ? teamB : teamA;

        batEntry.runsFor += inn.runs;
        batEntry.oversFor += effOvers;
        bowlEntry.runsAgainst += inn.runs;
        bowlEntry.oversAgainst += effOvers;
      }
    } else if (fallbackTeamAScore && fallbackTeamBScore) {
      const parseRuns = (s: string) => Number.parseInt(s.split('/')[0] ?? '0', 10) || 0;
      const aRuns = parseRuns(fallbackTeamAScore);
      const bRuns = parseRuns(fallbackTeamBScore);
      const overs = m.format === 'ODI' ? 50 : 20;
      if (aRuns > 0 || bRuns > 0) {
        teamA.runsFor += aRuns;
        teamA.oversFor += overs;
        teamA.runsAgainst += bRuns;
        teamA.oversAgainst += overs;
        teamB.runsFor += bRuns;
        teamB.oversFor += overs;
        teamB.runsAgainst += aRuns;
        teamB.oversAgainst += overs;
      }
    }
  };

  for (const m of matches) {
    ensureTeam(m.teamAShort, m.teamAName, m.category, m.teamALogo, m.teamAColor);
    ensureTeam(m.teamBShort, m.teamBName, m.category, m.teamBLogo, m.teamBColor);

    for (const arch of m.archives) {
      recordCompletedFixture(m, arch.cycleNumber, arch.winner, arch.teamAScore, arch.teamBScore);
    }
    if (m.status === 'COMPLETED') {
      recordCompletedFixture(m, m.cycleNumber, m.winner);
    }
  }

  return Array.from(teams.values())
    .map((t) => {
      const forRate = t.oversFor > 0 ? t.runsFor / t.oversFor : 0;
      const againstRate = t.oversAgainst > 0 ? t.runsAgainst / t.oversAgainst : 0;
      const nrrNum = t.oversFor > 0 || t.oversAgainst > 0 ? forRate - againstRate : 0;
      const nrr = `${nrrNum >= 0 ? '+' : ''}${nrrNum.toFixed(2)}`;
      return {
        team: t.team,
        short: t.short,
        category: t.category,
        logo: t.logo,
        color: t.color,
        played: t.played,
        won: t.won,
        lost: t.lost,
        tied: t.tied,
        pts: t.pts,
        nrr,
      };
    })
    .sort((a, b) => {
      if (b.pts !== a.pts) return b.pts - a.pts;
      if (Number(b.nrr) !== Number(a.nrr)) return Number(b.nrr) - Number(a.nrr);
      if (b.played !== a.played) return b.played - a.played;
      return a.team.localeCompare(b.team);
    });
}

export async function getMatchBallsSince(matchId: string, since: number) {
  const prisma = getPrisma();
  const match = await prisma.match.findUnique({ where: { id: matchId }, select: { id: true } });
  if (!match) {
    throw new AppError(404, 'Match not found', 'MATCH_NOT_FOUND');
  }

  const balls = await prisma.ball.findMany({
    where: {
      matchId,
      seq: { gt: since },
    },
    include: { aiCommentary: true },
    orderBy: { seq: 'asc' },
    take: 500,
  });

  return { balls };
}

export async function getCatchupRecovery(matchId: string, since: number) {
  const prisma = getPrisma();
  const match = await prisma.match.findUnique({ where: { id: matchId } });
  if (!match) {
    throw new AppError(404, 'Match not found', 'MATCH_NOT_FOUND');
  }

  const missedBalls = await prisma.ball.findMany({
    where: { matchId, seq: { gt: since } },
    orderBy: { seq: 'asc' },
  });

  const activeInn = await prisma.innings.findFirst({
    where: { matchId, cycleNumber: match.cycleNumber },
    orderBy: { inningsNumber: 'desc' },
  });

  return computeCatchupSummary(
    missedBalls,
    since + 1,
    activeInn?.battingTeam ?? match.teamAName
  );
}

export async function explainDelivery(matchId: string, seq: number, language = 'en') {
  const prisma = getPrisma();
  const ball = await prisma.ball.findUnique({
    where: { matchId_seq: { matchId, seq } },
  });
  if (!ball) {
    throw new AppError(404, 'Delivery not found', 'BALL_NOT_FOUND');
  }

  const rules: string[] = [];
  if (ball.extraType === 'wide') {
    rules.push('Wide Ball (MCC Law 22): The delivery passed too wide of the striker to play a normal cricket shot. The batting side receives 1 extra run (plus any runs run), and the delivery is NOT counted as a legal ball in the over.');
  } else if (ball.extraType === 'no_ball') {
    rules.push('No Ball (MCC Law 21): The bowler overstepped the popping crease or bowled an illegal delivery. 1 penalty extra is awarded, all runs scored off the bat still count, the ball does NOT count as legal, and in white-ball cricket the next ball is a Free Hit.');
  } else if (ball.extraType === 'bye') {
    rules.push('Byes (MCC Law 23): The ball passed the striker without touching bat or body, and batters completed runs. Runs are added to the team total as extras, NOT to the batter or bowler.');
  } else if (ball.extraType === 'leg_bye') {
    rules.push('Leg Byes (MCC Law 23.2): The ball struck the batter’s pad or body after attempting a shot or evading, allowing batters to cross. Credited to team extras, NOT to the batter or bowler.');
  }

  if (ball.wicket) {
    const dismissalExplanations: Record<string, string> = {
      lbw: 'LBW (Leg Before Wicket): The ball pitched in line or outside off, struck the pad before hitting the bat, and would have gone on to hit the stumps.',
      stumped: 'Stumped: The striker stepped out of the crease to play the ball, missed it, and the wicketkeeper broke the stumps before the batter grounded their bat or foot back.',
      run_out: 'Run Out: While attempting a run, the fielding side broke the stumps before the batter made their ground at that end. The wicket is not credited to the bowler.',
      bowled: 'Bowled: The delivery beat the bat and dislodged at least one bail off the stumps.',
      caught: 'Caught: The batter hit the ball cleanly and a fielder caught it on the full before it touched the boundary or ground.',
    };
    rules.push(dismissalExplanations[ball.dismissalType ?? 'caught'] ?? 'Wicket fallen under official cricket dismissal laws.');
  }

  if (rules.length === 0) {
    if (ball.runs === 6) {
      rules.push('Six (Boundary 6): The ball crossed the boundary rope completely on the full without bouncing.');
    } else if (ball.runs === 4) {
      rules.push('Four (Boundary 4): The ball bounced at least once before crossing or touching the boundary rope.');
    } else if (ball.runs === 0) {
      rules.push('Dot Ball: A legal delivery off which 0 runs were scored — builds pressure on the batting side.');
    } else {
      rules.push(`Running Between Wickets: ${ball.batsman} and ${ball.nonStriker} crossed cleanly for ${ball.runs} run${ball.runs > 1 ? 's' : ''}.`);
    }
  }

  let explanation = rules.join(' ');
  const aiRes = await generateWithAI({
    systemPrompt: `Explain this exact cricket delivery clearly for a fan in ${language === 'te' ? 'Telugu' : language === 'hi' ? 'Hindi' : 'English'} in 2 concise sentences using ONLY the verified delivery data and official cricket rules.`,
    userPrompt: JSON.stringify({
      overBall: `${ball.over}.${ball.ball}`,
      batsman: ball.batsman,
      bowler: ball.bowler,
      runs: ball.runs,
      extras: ball.extras,
      extraType: ball.extraType,
      wicket: ball.wicket,
      dismissalType: ball.dismissalType,
      ruleReference: explanation,
    }),
    temperature: 0.2,
    maxTokens: 140,
    timeoutMs: 3000,
  });

  if (aiRes) {
    explanation = aiRes.text;
  }

  return {
    seq: ball.seq,
    overBall: `${ball.over}.${ball.ball}`,
    batsman: ball.batsman,
    bowler: ball.bowler,
    badge: formatBallBadge(ball),
    ruleSummary: rules[0],
    explanation,
    provider: aiRes?.provider ?? 'cricket_rules_verified',
  };
}

export async function controlMatchSimulator(
  matchId: string,
  action: 'step' | 'pause' | 'resume' | 'burst',
  count = 1
) {
  const prisma = getPrisma();
  const match = await prisma.match.findUnique({ where: { id: matchId } });
  if (!match) {
    throw new AppError(404, 'Match not found', 'MATCH_NOT_FOUND');
  }

  if (action === 'pause') {
    const updated = await prisma.match.update({
      where: { id: matchId },
      data: { simulatorPaused: true },
    });
    return { status: 'paused', match: updated };
  }

  if (action === 'resume') {
    const updated = await prisma.match.update({
      where: { id: matchId },
      data: { simulatorPaused: false },
    });
    return { status: 'resumed', match: updated };
  }

  const steps = action === 'burst' ? Math.min(20, Math.max(1, count)) : 1;
  const generated = [];
  for (let i = 0; i < steps; i++) {
    const ev = await generateNextBall(matchId, { force: true });
    if (ev) generated.push(ev);
  }
  return { status: 'simulated', generatedCount: generated.length, balls: generated };
}
