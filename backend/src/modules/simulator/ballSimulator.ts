import { getPrisma } from '../../database/prisma.js';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { getPubSub } from '../../services/pubsub.js';
import { scheduleAICommentary } from '../ai/commentary.service.js';
import { getSquad } from '../matches/squads.js';
import {
  lockPredictionsForOver,
  scorePredictionsForCompletedOver,
} from '../predictions/predictions.service.js';

export interface BallBroadcastEvent {
  type: 'ball';
  matchId: string;
  seq: number;
  cycleNumber: number;
  innings: number;
  over: number;
  ball: number;
  isLegal: boolean;
  batsman: string;
  nonStriker: string;
  bowler: string;
  runs: number;
  extras: number;
  totalRuns: number;
  extraType: string | null;
  wicket: boolean;
  dismissalType: string | null;
  dismissedPlayer: string | null;
  commentary: string;
  shotRegion: string | null;
  timestamp: string;
}

const SHOT_REGIONS = ['cover', 'midwicket', 'straight', 'long_on', 'point', 'fine_leg', 'third_man', 'square_leg'];

function createSeededRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let globalRng = createSeededRng(env.simulatorSeed);
const matchLocks = new Map<string, Promise<unknown>>();

export function resetSimulatorSeed(seed: number) {
  globalRng = createSeededRng(seed);
}

async function withMatchLock<T>(matchId: string, fn: () => Promise<T>): Promise<T> {
  const prev = matchLocks.get(matchId) ?? Promise.resolve();
  let resolveNext!: () => void;
  const next = new Promise<void>((res) => {
    resolveNext = res;
  });
  matchLocks.set(matchId, next);
  await prev;
  try {
    return await fn();
  } finally {
    resolveNext();
  }
}

function generateRealisticDelivery(rng: () => number, striker: string, bowler: string) {
  const roll = rng();
  const region = SHOT_REGIONS[Math.floor(rng() * SHOT_REGIONS.length)];

  // Weighted realistic T20 outcome distribution
  if (roll < 0.055) {
    // Wicket (no impossible combinations: 0 bat runs, 0 extras, legal ball)
    const dismissals = ['caught', 'bowled', 'lbw', 'stumped', 'run_out'];
    const dismissalType = dismissals[Math.floor(rng() * dismissals.length)];
    return {
      runs: 0,
      extras: 0,
      extraType: null as string | null,
      isLegal: true,
      wicket: true,
      dismissalType,
      shotRegion: region,
      commentary: `OUT! ${bowler} gets ${striker} (${dismissalType})! Huge moment in the innings.`,
    };
  }
  if (roll < 0.105) {
    // Wide: 0 batsman runs, 1 extra, not a legal ball
    return {
      runs: 0,
      extras: 1,
      extraType: 'wide',
      isLegal: false,
      wicket: false,
      dismissalType: null,
      shotRegion: 'keeper',
      commentary: `Wide signalled! ${bowler} pushes it outside the tramline, 1 extra run.`,
    };
  }
  if (roll < 0.13) {
    // No ball: not legal, 1 extra + occasional bat runs
    const nbRuns = rng() < 0.4 ? 4 : rng() < 0.65 ? 1 : 0;
    return {
      runs: nbRuns,
      extras: 1,
      extraType: 'no_ball',
      isLegal: false,
      wicket: false,
      dismissalType: null,
      shotRegion: region,
      commentary: `No-ball! ${bowler} oversteps.${nbRuns > 0 ? ` ${striker} slams ${nbRuns} off it!` : ' Free hit coming up!'}`,
    };
  }
  if (roll < 0.155) {
    // Leg bye / bye
    const isBye = rng() < 0.4;
    const extRuns = rng() < 0.75 ? 1 : 2;
    return {
      runs: 0,
      extras: extRuns,
      extraType: isBye ? 'bye' : 'leg_bye',
      isLegal: true,
      wicket: false,
      dismissalType: null,
      shotRegion: 'fine_leg',
      commentary: `${isBye ? 'Bye' : 'Leg bye'}! They scamper across for ${extRuns}.`,
    };
  }
  if (roll < 0.43) {
    return {
      runs: 0,
      extras: 0,
      extraType: null,
      isLegal: true,
      wicket: false,
      dismissalType: null,
      shotRegion: region,
      commentary: `Dot ball! ${bowler} hits a probing length and ${striker} defends cleanly.`,
    };
  }
  if (roll < 0.73) {
    return {
      runs: 1,
      extras: 0,
      extraType: null,
      isLegal: true,
      wicket: false,
      dismissalType: null,
      shotRegion: region,
      commentary: `${striker} clips ${bowler} into the ${region.replace('_', ' ')} gap for a single.`,
    };
  }
  if (roll < 0.82) {
    const twoOrThree = rng() < 0.85 ? 2 : 3;
    return {
      runs: twoOrThree,
      extras: 0,
      extraType: null,
      isLegal: true,
      wicket: false,
      dismissalType: null,
      shotRegion: region,
      commentary: `Good running! ${striker} collects ${twoOrThree} runs through ${region.replace('_', ' ')}.`,
    };
  }
  if (roll < 0.935) {
    return {
      runs: 4,
      extras: 0,
      extraType: null,
      isLegal: true,
      wicket: false,
      dismissalType: null,
      shotRegion: region,
      commentary: `FOUR! ${striker} threads the needle through ${region.replace('_', ' ')} off ${bowler}!`,
    };
  }
  return {
    runs: 6,
    extras: 0,
    extraType: null,
    isLegal: true,
    wicket: false,
    dismissalType: null,
    shotRegion: region,
    commentary: `SIX! ${striker} launches ${bowler} deep over ${region.replace('_', ' ')}!`,
  };
}

export async function generateNextBall(
  matchId: string,
  options?: { overrideSeed?: number; force?: boolean }
): Promise<BallBroadcastEvent | null> {
  return withMatchLock(matchId, async () => {
    const prisma = getPrisma();
    const rng = options?.overrideSeed !== undefined ? createSeededRng(options.overrideSeed) : globalRng;

    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match) return null;
    if (match.simulatorPaused && !options?.force) return null;
    if (match.status === 'UPCOMING') return null;

    // Handle Completed match cycle restart for always-live matches while keeping seq strictly increasing!
    if (match.status === 'COMPLETED' || match.status === 'INNINGS_BREAK') {
      if (match.id !== 'demo' && !match.id.startsWith('live-')) return null;

      if (match.status === 'INNINGS_BREAK') {
        const teamBSquad = getSquad(match.teamBShort);
        const teamASquad = getSquad(match.teamAShort);
        await prisma.$transaction(async (tx) => {
          const existingInn2 = await tx.innings.findUnique({
            where: {
              matchId_cycleNumber_inningsNumber: {
                matchId: match.id,
                cycleNumber: match.cycleNumber,
                inningsNumber: 2,
              },
            },
          });
          if (!existingInn2) {
            await tx.innings.create({
              data: {
                matchId: match.id,
                cycleNumber: match.cycleNumber,
                inningsNumber: 2,
                battingTeam: teamBSquad.name,
                bowlingTeam: teamASquad.name,
                strikerName: teamBSquad.batters[0],
                nonStrikerName: teamBSquad.batters[1],
                currentBowler: teamASquad.bowlers[0],
                nextBatsmanIdx: 2,
                nextBowlerIdx: 1,
              },
            });
          }
          await tx.match.update({
            where: { id: match.id },
            data: { status: 'LIVE', currentInnings: 2 },
          });
        });
      } else {
        // Start fresh cycle on demo while NEVER resetting lastSeq
        const nextCycle = match.cycleNumber + 1;
        const teamASquad = getSquad(match.teamAShort);
        const teamBSquad = getSquad(match.teamBShort);
        await prisma.$transaction(async (tx) => {
          await tx.innings.create({
            data: {
              matchId: match.id,
              cycleNumber: nextCycle,
              inningsNumber: 1,
              battingTeam: teamASquad.name,
              bowlingTeam: teamBSquad.name,
              strikerName: teamASquad.batters[0],
              nonStrikerName: teamASquad.batters[1],
              currentBowler: teamBSquad.bowlers[0],
              nextBatsmanIdx: 2,
              nextBowlerIdx: 1,
            },
          });
          await tx.match.update({
            where: { id: match.id },
            data: {
              status: 'LIVE',
              currentInnings: 1,
              cycleNumber: nextCycle,
              target: null,
              winner: null,
              resultSummary: null,
            },
          });
        });
      }
    }

    const refreshedMatch = await prisma.match.findUniqueOrThrow({ where: { id: matchId } });
    const activeInn = await prisma.innings.findUnique({
      where: {
        matchId_cycleNumber_inningsNumber: {
          matchId: refreshedMatch.id,
          cycleNumber: refreshedMatch.cycleNumber,
          inningsNumber: refreshedMatch.currentInnings,
        },
      },
    });
    if (!activeInn) return null;

    const battingSquad = getSquad(
      activeInn.battingTeam === refreshedMatch.teamAName
        ? refreshedMatch.teamAShort
        : refreshedMatch.teamBShort
    );
    const bowlingSquad = getSquad(
      activeInn.bowlingTeam === refreshedMatch.teamAName
        ? refreshedMatch.teamAShort
        : refreshedMatch.teamBShort
    );

    const over = Math.floor(activeInn.legalBalls / 6);
    const delivery = generateRealisticDelivery(rng, activeInn.strikerName, activeInn.currentBowler);
    const totalRuns = delivery.runs + delivery.extras;
    const ballNumberInOver = delivery.isLegal ? (activeInn.legalBalls % 6) + 1 : (activeInn.legalBalls % 6) || 1;
    const newLegalBalls = activeInn.legalBalls + (delivery.isLegal ? 1 : 0);
    const newRuns = activeInn.runs + totalRuns;
    const newWickets = activeInn.wickets + (delivery.wicket ? 1 : 0);

    let nextStriker = activeInn.strikerName;
    let nextNonStriker = activeInn.nonStrikerName;
    let nextBatsmanIdx = activeInn.nextBatsmanIdx;
    let nextBowler = activeInn.currentBowler;
    let nextBowlerIdx = activeInn.nextBowlerIdx;
    let dismissedPlayer: string | null = null;

    if (delivery.wicket) {
      dismissedPlayer = activeInn.strikerName;
      if (newWickets < 10) {
        nextStriker = battingSquad.batters[nextBatsmanIdx] ?? `Batter ${nextBatsmanIdx + 1}`;
        nextBatsmanIdx += 1;
      }
    } else if (
      delivery.runs % 2 === 1 ||
      ((delivery.extraType === 'bye' || delivery.extraType === 'leg_bye') && delivery.extras % 2 === 1)
    ) {
      [nextStriker, nextNonStriker] = [nextNonStriker, nextStriker];
    }

    const overCompleted = delivery.isLegal && newLegalBalls % 6 === 0;
    if (overCompleted) {
      [nextStriker, nextNonStriker] = [nextNonStriker, nextStriker];
      // Respect real cricket quota rules: no consecutive overs by the same bowler,
      // and cap overs per bowler in limited-overs formats (4 overs in T20, 10 in ODI).
      const maxLegalPerBowler =
        activeInn.maxOvers <= 20 ? 24 : activeInn.maxOvers <= 50 ? 60 : Number.MAX_SAFE_INTEGER;
      const legalRows = await prisma.ball.findMany({
        where: { inningsId: activeInn.id, isLegal: true },
        select: { bowler: true },
      });
      const counts = new Map<string, number>();
      for (const r of legalRows) {
        counts.set(r.bowler, (counts.get(r.bowler) ?? 0) + 1);
      }
      counts.set(activeInn.currentBowler, (counts.get(activeInn.currentBowler) ?? 0) + 1);

      let chosenIdx = nextBowlerIdx % bowlingSquad.bowlers.length;
      for (let offset = 0; offset < bowlingSquad.bowlers.length; offset++) {
        const idx = (nextBowlerIdx + offset) % bowlingSquad.bowlers.length;
        const candidate = bowlingSquad.bowlers[idx];
        if (
          candidate !== activeInn.currentBowler &&
          (counts.get(candidate) ?? 0) < maxLegalPerBowler
        ) {
          chosenIdx = idx;
          break;
        }
      }
      if (bowlingSquad.bowlers[chosenIdx] === activeInn.currentBowler && bowlingSquad.bowlers.length > 1) {
        chosenIdx = (chosenIdx + 1) % bowlingSquad.bowlers.length;
      }
      nextBowler = bowlingSquad.bowlers[chosenIdx];
      nextBowlerIdx = chosenIdx + 1;
    }

    const inningsEnded =
      newWickets >= 10 ||
      newLegalBalls >= activeInn.maxOvers * 6 ||
      (refreshedMatch.currentInnings === 2 &&
        refreshedMatch.target !== null &&
        newRuns >= refreshedMatch.target);

    // Transaction-safe sequence allocation and state update
    const createdBall = await prisma.$transaction(async (tx) => {
      const updatedMatch = await tx.match.update({
        where: { id: refreshedMatch.id },
        data: { lastSeq: { increment: 1 } },
      });

      const ball = await tx.ball.create({
        data: {
          matchId: refreshedMatch.id,
          inningsId: activeInn.id,
          cycleNumber: refreshedMatch.cycleNumber,
          seq: updatedMatch.lastSeq,
          innings: refreshedMatch.currentInnings,
          over,
          ball: ballNumberInOver,
          isLegal: delivery.isLegal,
          batsman: activeInn.strikerName,
          nonStriker: activeInn.nonStrikerName,
          bowler: activeInn.currentBowler,
          runs: delivery.runs,
          extras: delivery.extras,
          totalRuns,
          extraType: delivery.extraType,
          wicket: delivery.wicket,
          dismissalType: delivery.dismissalType,
          dismissedPlayer,
          commentary: delivery.commentary,
          shotRegion: delivery.shotRegion,
        },
      });

      await tx.innings.update({
        where: { id: activeInn.id },
        data: {
          runs: newRuns,
          wickets: newWickets,
          legalBalls: newLegalBalls,
          extras: { increment: delivery.extras },
          wides: { increment: delivery.extraType === 'wide' ? delivery.extras : 0 },
          noBalls: { increment: delivery.extraType === 'no_ball' ? delivery.extras : 0 },
          byes: { increment: delivery.extraType === 'bye' ? delivery.extras : 0 },
          legByes: { increment: delivery.extraType === 'leg_bye' ? delivery.extras : 0 },
          fours: { increment: delivery.runs === 4 ? 1 : 0 },
          sixes: { increment: delivery.runs === 6 ? 1 : 0 },
          strikerName: nextStriker,
          nonStrikerName: nextNonStriker,
          currentBowler: nextBowler,
          nextBatsmanIdx,
          nextBowlerIdx,
          isCompleted: inningsEnded,
        },
      });

      if (inningsEnded) {
        if (refreshedMatch.currentInnings === 1) {
          await tx.match.update({
            where: { id: refreshedMatch.id },
            data: {
              status: 'INNINGS_BREAK',
              target: newRuns + 1,
            },
          });
        } else {
          const target = refreshedMatch.target ?? 1;
          const chased = newRuns >= target;
          const winner = chased
            ? activeInn.battingTeam
            : newRuns === target - 1
              ? 'Match Tied'
              : activeInn.bowlingTeam;
          const summary = chased
            ? `${activeInn.battingTeam} won by ${10 - newWickets} wickets`
            : newRuns === target - 1
              ? 'Match ended in a thrilling tie'
              : `${activeInn.bowlingTeam} won by ${target - 1 - newRuns} runs`;

          await tx.match.update({
            where: { id: refreshedMatch.id },
            data: {
              status: 'COMPLETED',
              winner,
              resultSummary: summary,
              completedAt: new Date(),
            },
          });

          const inn1 = await tx.innings.findUnique({
            where: {
              matchId_cycleNumber_inningsNumber: {
                matchId: refreshedMatch.id,
                cycleNumber: refreshedMatch.cycleNumber,
                inningsNumber: 1,
              },
            },
          });

          await tx.matchArchive.create({
            data: {
              matchId: refreshedMatch.id,
              cycleNumber: refreshedMatch.cycleNumber,
              summaryText: summary,
              highlights: [
                `${inn1?.battingTeam ?? refreshedMatch.teamAName} posted ${inn1?.runs ?? 0}/${inn1?.wickets ?? 0}.`,
                `${activeInn.battingTeam} finished at ${newRuns}/${newWickets}.`,
                summary,
              ],
              teamAScore: `${inn1?.runs ?? 0}/${inn1?.wickets ?? 0}`,
              teamBScore: `${newRuns}/${newWickets}`,
              winner,
            },
          });
        }
      }

      return ball;
    });

    // Lock pending predictions as soon as an over starts; score when over or innings finishes
    await lockPredictionsForOver(
      refreshedMatch.id,
      refreshedMatch.cycleNumber,
      refreshedMatch.currentInnings,
      over
    ).catch((e) => logger.warn('Lock predictions failed', { error: String(e) }));

    if (overCompleted || inningsEnded) {
      await scorePredictionsForCompletedOver(
        refreshedMatch.id,
        refreshedMatch.cycleNumber,
        refreshedMatch.currentInnings,
        over
      ).catch((e) => logger.warn('Score predictions failed', { error: String(e) }));
    }

    const payload: BallBroadcastEvent = {
      type: 'ball',
      matchId: createdBall.matchId,
      seq: createdBall.seq,
      cycleNumber: createdBall.cycleNumber,
      innings: createdBall.innings,
      over: createdBall.over,
      ball: createdBall.ball,
      isLegal: createdBall.isLegal,
      batsman: createdBall.batsman,
      nonStriker: createdBall.nonStriker,
      bowler: createdBall.bowler,
      runs: createdBall.runs,
      extras: createdBall.extras,
      totalRuns: createdBall.totalRuns,
      extraType: createdBall.extraType,
      wicket: createdBall.wicket,
      dismissalType: createdBall.dismissalType,
      dismissedPlayer: createdBall.dismissedPlayer,
      commentary: createdBall.commentary,
      shotRegion: createdBall.shotRegion,
      timestamp: createdBall.timestamp.toISOString(),
    };

    // Publish immediately so WebSocket delivery stays well under 100ms
    await getPubSub().publish(`match:${createdBall.matchId}`, payload);

    // Queue asynchronous AI commentary (never blocks delivery broadcast)
    scheduleAICommentary(createdBall);

    return payload;
  });
}

let simulatorTimer: NodeJS.Timeout | null = null;
let simulatorTickCount = 0;

export function startSimulatorLoop(): void {
  if (!env.simulatorEnabled || simulatorTimer) return;
  const intervalMs = Math.max(1000, env.simulatorIntervalMs);
  simulatorTimer = setInterval(() => {
    simulatorTickCount += 1;
    generateNextBall('demo').catch((err) => {
      logger.error('Simulator tick failed', {
        matchId: 'demo',
        error: err instanceof Error ? err.message : String(err),
      });
    });

    if (simulatorTickCount % 2 === 0) {
      for (const extraId of ['live-rcb-mi', 'live-aus-eng', 'live-csk-kkr', 'live-dom-mum-kar']) {
        generateNextBall(extraId).catch(() => {});
      }
    }
  }, intervalMs);
  logger.info('Live ball simulator started', {
    matches: ['demo', 'live-rcb-mi', 'live-aus-eng', 'live-csk-kkr', 'live-dom-mum-kar'],
    intervalMs,
  });
}

export function stopSimulatorLoop(): void {
  if (simulatorTimer) {
    clearInterval(simulatorTimer);
    simulatorTimer = null;
    logger.info('Live ball simulator stopped');
  }
}
