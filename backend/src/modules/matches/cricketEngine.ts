import type { Ball, Innings } from '@prisma/client';

export interface BatterStats {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut: boolean;
  dismissalType: string | null;
  dismissedBy: string | null;
  dotBalls: number;
  outDesc?: string;
}

export interface BowlerStats {
  name: string;
  legalBalls: number;
  overs: string;
  runsConceded: number;
  wickets: number;
  economy: number;
  maidens?: number;
  wides: number;
  noBalls: number;
  dotBalls: number;
  dotBallPct: number;
}

export interface OverSummary {
  over: number;
  overNumber: number; // 1-indexed for display
  runs: number;
  wickets: number;
  legalBalls: number;
  bowler: string;
  cumulativeRuns: number;
  runRate: number;
  balls: Array<{
    seq: number;
    runs: number;
    extras: number;
    totalRuns: number;
    extraType: string | null;
    wicket: boolean;
    isLegal: boolean;
    label: string;
  }>;
}

export interface PartnershipStat {
  wicketNumber: number;
  batsman1: string;
  batsman2: string;
  runs: number;
  balls: number;
  batsman1Runs: number;
  batsman2Runs: number;
  isActive: boolean;
}

export interface InningsScorecard {
  inningsNumber: number;
  battingTeam: string;
  bowlingTeam: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  oversFloat: number;
  runRate: number;
  extras: {
    total: number;
    wides: number;
    noBalls: number;
    byes: number;
    legByes: number;
  };
  fours: number;
  sixes: number;
  boundaryRuns: number;
  batters: BatterStats[];
  bowlers: BowlerStats[];
  overSummaries: OverSummary[];
  partnerships: PartnershipStat[];
  currentPartnership: PartnershipStat | null;
  recentBalls: Ball[];
}

export function formatOvers(legalBalls: number): string {
  const completed = Math.floor(legalBalls / 6);
  const rem = legalBalls % 6;
  return `${completed}.${rem}`;
}

export function oversToFloat(legalBalls: number): number {
  return Number((legalBalls / 6).toFixed(4));
}

export function formatBallBadge(ball: Pick<Ball, 'runs' | 'extras' | 'extraType' | 'wicket' | 'totalRuns'>): string {
  if (ball.wicket) return 'W';
  if (ball.extraType === 'wide') return ball.extras > 1 ? `${ball.extras}WD` : 'WD';
  if (ball.extraType === 'no_ball') return ball.runs > 0 ? `${ball.runs}+NB` : 'NB';
  if (ball.extraType === 'bye') return `${ball.extras}B`;
  if (ball.extraType === 'leg_bye') return `${ball.extras}LB`;
  if (ball.runs === 0) return '•';
  return String(ball.runs);
}

export function computeInningsScorecard(
  balls: Ball[],
  inningsNumber: number,
  battingTeam: string,
  bowlingTeam: string,
  inningsFallback?: {
    runs: number;
    wickets: number;
    legalBalls: number;
    fours?: number;
    sixes?: number;
  }
): InningsScorecard {
  const sorted = [...balls].sort((a, b) => a.seq - b.seq);

  let totalRuns = 0;
  let wickets = 0;
  let legalBalls = 0;
  let totalExtras = 0;
  let wides = 0;
  let noBalls = 0;
  let byes = 0;
  let legByes = 0;
  let fours = 0;
  let sixes = 0;

  const batterMap = new Map<string, BatterStats>();
  const bowlerMap = new Map<string, BowlerStats>();
  const overMap = new Map<number, OverSummary>();

  const ensureBatter = (name: string): BatterStats => {
    let entry = batterMap.get(name);
    if (!entry) {
      entry = {
        name,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strikeRate: 0,
        isOut: false,
        dismissalType: null,
        dismissedBy: null,
        dotBalls: 0,
      };
      batterMap.set(name, entry);
    }
    return entry;
  };

  const ensureBowler = (name: string): BowlerStats => {
    let entry = bowlerMap.get(name);
    if (!entry) {
      entry = {
        name,
        legalBalls: 0,
        overs: '0.0',
        runsConceded: 0,
        wickets: 0,
        economy: 0,
        wides: 0,
        noBalls: 0,
        dotBalls: 0,
        dotBallPct: 0,
      };
      bowlerMap.set(name, entry);
    }
    return entry;
  };

  const partnerships: PartnershipStat[] = [];
  let activePartnership: PartnershipStat | null = null;

  for (const b of sorted) {
    totalRuns += b.totalRuns;
    totalExtras += b.extras;

    if (b.extraType === 'wide') wides += b.extras;
    else if (b.extraType === 'no_ball') noBalls += b.extras;
    else if (b.extraType === 'bye') byes += b.extras;
    else if (b.extraType === 'leg_bye') legByes += b.extras;

    if (b.isLegal) legalBalls += 1;
    if (b.runs === 4) fours += 1;
    if (b.runs === 6) sixes += 1;

    const striker = ensureBatter(b.batsman);
    ensureBatter(b.nonStriker);

    if (b.extraType !== 'wide') {
      striker.balls += 1;
      striker.runs += b.runs;
      if (b.runs === 4) striker.fours += 1;
      if (b.runs === 6) striker.sixes += 1;
      if (b.runs === 0 && !b.wicket && b.extras === 0) striker.dotBalls += 1;
    }

    const bowler = ensureBowler(b.bowler);
    if (b.isLegal) bowler.legalBalls += 1;
    if (b.extraType === 'wide') bowler.wides += 1;
    if (b.extraType === 'no_ball') bowler.noBalls += 1;

    // Byes & leg-byes are NOT charged to the bowler
    const bowlerRuns =
      b.extraType === 'bye' || b.extraType === 'leg_bye' ? 0 : b.runs + (b.extraType === 'wide' || b.extraType === 'no_ball' ? b.extras : 0);
    bowler.runsConceded += bowlerRuns;
    if (b.totalRuns === 0 && !b.wicket) bowler.dotBalls += 1;

    if (!activePartnership) {
      activePartnership = {
        wicketNumber: wickets + 1,
        batsman1: b.batsman,
        batsman2: b.nonStriker,
        runs: 0,
        balls: 0,
        batsman1Runs: 0,
        batsman2Runs: 0,
        isActive: true,
      };
    }

    activePartnership.runs += b.totalRuns;
    if (b.extraType !== 'wide') {
      activePartnership.balls += 1;
    }
    if (b.batsman === activePartnership.batsman1) {
      activePartnership.batsman1Runs += b.runs;
    } else if (b.batsman === activePartnership.batsman2) {
      activePartnership.batsman2Runs += b.runs;
    }

    if (b.wicket) {
      wickets += 1;
      const outName = b.dismissedPlayer || b.batsman;
      const outBatter = ensureBatter(outName);
      outBatter.isOut = true;
      outBatter.dismissalType = b.dismissalType ?? 'out';
      outBatter.dismissedBy = b.dismissalType === 'run_out' ? 'Fielding' : b.bowler;
      if (b.dismissalType !== 'run_out') {
        bowler.wickets += 1;
      }
      activePartnership.isActive = false;
      partnerships.push(activePartnership);
      activePartnership = null;
    }

    let ov = overMap.get(b.over);
    if (!ov) {
      ov = {
        over: b.over,
        overNumber: b.over + 1,
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        bowler: b.bowler,
        cumulativeRuns: 0,
        runRate: 0,
        balls: [],
      };
      overMap.set(b.over, ov);
    }
    ov.runs += b.totalRuns;
    if (b.wicket) ov.wickets += 1;
    if (b.isLegal) ov.legalBalls += 1;
    ov.cumulativeRuns = totalRuns;
    const ovFloat = legalBalls > 0 ? legalBalls / 6 : 1 / 6;
    ov.runRate = Number((totalRuns / ovFloat).toFixed(2));
    ov.balls.push({
      seq: b.seq,
      runs: b.runs,
      extras: b.extras,
      totalRuns: b.totalRuns,
      extraType: b.extraType,
      wicket: b.wicket,
      isLegal: b.isLegal,
      label: formatBallBadge(b),
    });
  }

  if (activePartnership) {
    partnerships.push(activePartnership);
  }

  for (const bat of batterMap.values()) {
    bat.strikeRate = bat.balls > 0 ? Number(((bat.runs / bat.balls) * 100).toFixed(1)) : 0;
  }

  for (const bowl of bowlerMap.values()) {
    bowl.overs = formatOvers(bowl.legalBalls);
    const totalBowlDeliveries = bowl.legalBalls + bowl.wides + bowl.noBalls;
    bowl.economy =
      bowl.legalBalls > 0
        ? Number(((bowl.runsConceded / bowl.legalBalls) * 6).toFixed(2))
        : Number(bowl.runsConceded.toFixed(2));
    bowl.dotBallPct =
      totalBowlDeliveries > 0 ? Number(((bowl.dotBalls / totalBowlDeliveries) * 100).toFixed(1)) : 0;
  }

  const resolvedRuns = sorted.length === 0 && inningsFallback ? inningsFallback.runs : totalRuns;
  const resolvedWickets = sorted.length === 0 && inningsFallback ? inningsFallback.wickets : wickets;
  const resolvedLegalBalls = sorted.length === 0 && inningsFallback ? inningsFallback.legalBalls : legalBalls;
  const resolvedFours = sorted.length === 0 && inningsFallback?.fours !== undefined ? inningsFallback.fours : fours;
  const resolvedSixes = sorted.length === 0 && inningsFallback?.sixes !== undefined ? inningsFallback.sixes : sixes;

  const overs = formatOvers(resolvedLegalBalls);
  const oversFloat = oversToFloat(resolvedLegalBalls);
  const runRate = resolvedLegalBalls > 0 ? Number(((resolvedRuns / resolvedLegalBalls) * 6).toFixed(2)) : 0;

  return {
    inningsNumber,
    battingTeam,
    bowlingTeam,
    runs: resolvedRuns,
    wickets: resolvedWickets,
    legalBalls: resolvedLegalBalls,
    overs,
    oversFloat,
    runRate,
    extras: {
      total: totalExtras,
      wides,
      noBalls,
      byes,
      legByes,
    },
    fours: resolvedFours,
    sixes: resolvedSixes,
    boundaryRuns: resolvedFours * 4 + resolvedSixes * 6,
    batters: Array.from(batterMap.values()),
    bowlers: Array.from(bowlerMap.values()),
    overSummaries: Array.from(overMap.values()).sort((a, b) => a.over - b.over),
    partnerships,
    currentPartnership: activePartnership ?? (partnerships.length > 0 ? partnerships[partnerships.length - 1] : null),
    recentBalls: sorted.slice(-18).reverse(),
  };
}

export function computeWhatChanged(scorecard: InningsScorecard, target: number | null, maxOvers = 20) {
  const overs = scorecard.overSummaries;
  if (overs.length === 0) {
    return {
      hasData: false,
      headline: 'Innings just started — awaiting opening deliveries.',
      previousOver: null,
      currentOver: null,
      runRateDelta: 0,
      requiredRunRate: target ? Number((target / maxOvers).toFixed(2)) : null,
      wicketImpactSummary: null,
    };
  }

  const currentOver = overs[overs.length - 1];
  const previousOver = overs.length >= 2 ? overs[overs.length - 2] : null;
  const prevRR = previousOver ? previousOver.runRate : scorecard.runRate;
  const runRateDelta = Number((scorecard.runRate - prevRR).toFixed(2));

  const ballsRemaining = Math.max(0, maxOvers * 6 - scorecard.legalBalls);
  const runsNeeded = target ? Math.max(0, target - scorecard.runs) : null;
  const requiredRunRate =
    target && ballsRemaining > 0 && runsNeeded !== null
      ? Number(((runsNeeded / ballsRemaining) * 6).toFixed(2))
      : null;

  let headline = `${scorecard.battingTeam} scored ${currentOver.runs} run${currentOver.runs === 1 ? '' : 's'} in over ${currentOver.overNumber}.`;
  if (previousOver) {
    const diff = currentOver.runs - previousOver.runs;
    if (currentOver.wickets > 0) {
      headline = `Breakthrough! ${currentOver.wickets} wicket fell in over ${currentOver.overNumber} (${currentOver.runs} runs conceded).`;
    } else if (diff >= 5) {
      headline = `Momentum surge: Over ${currentOver.overNumber} yielded ${currentOver.runs} runs (+${diff} vs previous over).`;
    } else if (diff <= -4) {
      headline = `${scorecard.bowlingTeam} tightened the screws: only ${currentOver.runs} runs in over ${currentOver.overNumber} (${diff} vs over ${previousOver.overNumber}).`;
    } else if (requiredRunRate !== null && requiredRunRate > scorecard.runRate) {
      headline = `${scorecard.battingTeam} scored ${currentOver.runs} in over ${currentOver.overNumber}; required rate now stands at ${requiredRunRate}.`;
    }
  }

  const recentWicketBall = scorecard.recentBalls.find((b) => b.wicket) ?? null;
  const outBatter = recentWicketBall
    ? scorecard.batters.find((bt) => bt.name === (recentWicketBall.dismissedPlayer || recentWicketBall.batsman))
    : null;

  return {
    hasData: true,
    headline,
    previousOver,
    currentOver,
    runRateDelta,
    requiredRunRate,
    runsNeeded,
    ballsRemaining,
    wicketImpactSummary: recentWicketBall
      ? {
          batsman: recentWicketBall.dismissedPlayer || recentWicketBall.batsman,
          runsScored: outBatter?.runs ?? 0,
          ballsFaced: outBatter?.balls ?? 0,
          dismissalType: recentWicketBall.dismissalType ?? 'out',
          wicketsRemaining: Math.max(0, 10 - scorecard.wickets),
          scoreAtFall: `${scorecard.runs}/${scorecard.wickets} (${scorecard.overs} ov)`,
        }
      : null,
  };
}

export function computeCatchupSummary(balls: Ball[], fromSeq: number, teamName: string) {
  const missed = balls.filter((b) => b.seq >= fromSeq).sort((a, b) => a.seq - b.seq);
  const runs = missed.reduce((s, b) => s + b.totalRuns, 0);
  const wickets = missed.filter((b) => b.wicket).length;
  const fours = missed.filter((b) => b.runs === 4).length;
  const sixes = missed.filter((b) => b.runs === 6).length;
  const count = missed.length;

  const text =
    count === 0
      ? 'You are completely caught up with the live feed.'
      : `You missed ${count} deliver${count === 1 ? 'y' : 'ies'}. ${teamName} scored ${runs} run${runs === 1 ? '' : 's'} and lost ${wickets} wicket${wickets === 1 ? '' : 's'} during the interruption${fours + sixes > 0 ? ` (${fours} fours, ${sixes} sixes)` : ''}.`;

  return {
    missedCount: count,
    runs,
    wickets,
    fours,
    sixes,
    fromSeq,
    toSeq: missed.length > 0 ? missed[missed.length - 1].seq : fromSeq - 1,
    summaryText: text,
  };
}

export function getScoringBucket(runsInOver: number): '0-5' | '6-10' | '11+' {
  if (runsInOver <= 5) return '0-5';
  if (runsInOver <= 10) return '6-10';
  return '11+';
}

export function scorePredictionBucket(
  predicted: '0-5' | '6-10' | '11+',
  actualRuns: number
): { points: number; outcome: 'EXACT' | 'ADJACENT' | 'MISS'; actualBucket: '0-5' | '6-10' | '11+' } {
  const actualBucket = getScoringBucket(actualRuns);
  if (predicted === actualBucket) {
    return { points: 10, outcome: 'EXACT', actualBucket };
  }
  const order: Record<'0-5' | '6-10' | '11+', number> = { '0-5': 0, '6-10': 1, '11+': 2 };
  if (Math.abs(order[predicted] - order[actualBucket]) === 1) {
    return { points: 3, outcome: 'ADJACENT', actualBucket };
  }
  return { points: 0, outcome: 'MISS', actualBucket };
}

export interface ExternalInningsScorecard {
  inningsNumber: number;
  battingTeam: string;
  battingShort?: string;
  runs: number;
  wickets: number;
  overs: number;
  legalBalls: number;
  runRate: number;
  extras: {
    total: number;
    wides: number;
    noBalls: number;
    byes: number;
    legByes: number;
    penalty?: number;
  };
  fours: number;
  sixes: number;
  batters: BatterStats[];
  bowlers: BowlerStats[];
  partnerships: PartnershipStat[];
  fow?: Array<{ batsmanName: string; over: number; runs: number; ballNbr: number }>;
}

export function buildScorecardsForMatch(
  externalScorecardRaw: unknown,
  inningsRows: Innings[],
  balls: Ball[]
): InningsScorecard[] {
  const extList = Array.isArray(externalScorecardRaw)
    ? (externalScorecardRaw as ExternalInningsScorecard[])
    : [];

  return inningsRows.map((inn) => {
    const ballsForInnings = balls.filter((b) => b.innings === inn.inningsNumber);
    const base = computeInningsScorecard(
      ballsForInnings,
      inn.inningsNumber,
      inn.battingTeam,
      inn.bowlingTeam,
      {
        runs: inn.runs,
        wickets: inn.wickets,
        legalBalls: inn.legalBalls,
        fours: inn.fours,
        sixes: inn.sixes,
      }
    );

    const ext = extList.find((e) => e.inningsNumber === inn.inningsNumber);
    if (!ext) {
      return base;
    }

    const fours = ext.fours ?? base.fours;
    const sixes = ext.sixes ?? base.sixes;
    const runs = ext.runs ?? base.runs;
    const wickets = ext.wickets ?? base.wickets;
    const legalBalls = ext.legalBalls || base.legalBalls;
    const partnerships = ext.partnerships?.length ? ext.partnerships : base.partnerships;

    return {
      ...base,
      runs,
      wickets,
      legalBalls,
      overs: formatOvers(legalBalls),
      oversFloat: oversToFloat(legalBalls),
      runRate: ext.runRate || base.runRate,
      extras: {
        total: ext.extras?.total ?? base.extras.total,
        wides: ext.extras?.wides ?? base.extras.wides,
        noBalls: ext.extras?.noBalls ?? base.extras.noBalls,
        byes: ext.extras?.byes ?? base.extras.byes,
        legByes: ext.extras?.legByes ?? base.extras.legByes,
      },
      fours,
      sixes,
      boundaryRuns: fours * 4 + sixes * 6,
      batters: ext.batters?.length ? ext.batters : base.batters,
      bowlers: ext.bowlers?.length ? ext.bowlers : base.bowlers,
      partnerships,
      currentPartnership:
        partnerships.find((p) => p.isActive) ??
        (partnerships.length > 0 ? partnerships[partnerships.length - 1] : base.currentPartnership),
    };
  });
}
