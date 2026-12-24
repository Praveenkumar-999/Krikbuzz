import { z } from 'zod';
import { getPrisma } from '../../database/prisma.js';
import { AppError } from '../../middleware/errorHandler.js';
import { scorePredictionBucket } from '../matches/cricketEngine.js';

export const submitPredictionSchema = z.object({
  innings: z.number().int().min(1).max(2),
  over: z.number().int().min(0).max(49),
  bucket: z.enum(['0-5', '6-10', '11+']),
});

export async function submitPrediction(
  userId: string,
  matchId: string,
  input: z.infer<typeof submitPredictionSchema>
) {
  const prisma = getPrisma();
  const match = await prisma.match.findUnique({ where: { id: matchId } });
  if (!match) {
    throw new AppError(404, 'Match not found', 'MATCH_NOT_FOUND');
  }
  if (match.status === 'COMPLETED' || match.status === 'UPCOMING') {
    throw new AppError(409, `Predictions are closed while match is ${match.status}`, 'MATCH_NOT_ACCEPTING_PREDICTIONS');
  }
  if (input.innings < match.currentInnings) {
    throw new AppError(409, 'Innings has already finished', 'INNINGS_COMPLETED');
  }

  const inningsRow = await prisma.innings.findUnique({
    where: {
      matchId_cycleNumber_inningsNumber: {
        matchId: match.id,
        cycleNumber: match.cycleNumber,
        inningsNumber: input.innings,
      },
    },
  });

  if (inningsRow && inningsRow.isCompleted) {
    throw new AppError(409, 'Target innings is already completed', 'INNINGS_COMPLETED');
  }

  // Over has already started if any ball in this (cycleNumber, innings, over) exists or current legalBalls > over * 6
  const existingBallInOver = await prisma.ball.findFirst({
    where: {
      matchId: match.id,
      cycleNumber: match.cycleNumber,
      innings: input.innings,
      over: input.over,
    },
    select: { id: true },
  });

  const currentOverIndex = inningsRow ? Math.floor(inningsRow.legalBalls / 6) : 0;
  if (existingBallInOver || (input.innings === match.currentInnings && input.over < currentOverIndex)) {
    throw new AppError(409, `Over ${input.over + 1} has already started and predictions are locked`, 'OVER_LOCKED');
  }

  const prediction = await prisma.prediction.create({
    data: {
      userId,
      matchId: match.id,
      cycleNumber: match.cycleNumber,
      innings: input.innings,
      over: input.over,
      bucket: input.bucket,
      status: 'PENDING',
    },
  });

  await prisma.userAchievement
    .upsert({
      where: { userId_code: { userId, code: 'FIRST_PREDICTION' } },
      update: {},
      create: {
        userId,
        code: 'FIRST_PREDICTION',
        title: 'Crystal Ball',
        description: 'Submitted your first live over prediction.',
        icon: 'sparkles',
      },
    })
    .catch(() => {});

  return prediction;
}

export async function lockPredictionsForOver(
  matchId: string,
  cycleNumber: number,
  innings: number,
  over: number
): Promise<void> {
  const prisma = getPrisma();
  await prisma.prediction.updateMany({
    where: {
      matchId,
      cycleNumber,
      innings,
      over,
      status: 'PENDING',
    },
    data: { status: 'LOCKED' },
  });
}

export async function scorePredictionsForCompletedOver(
  matchId: string,
  cycleNumber: number,
  innings: number,
  over: number
): Promise<number> {
  const prisma = getPrisma();

  const pendingOrLocked = await prisma.prediction.findMany({
    where: {
      matchId,
      cycleNumber,
      innings,
      over,
      status: { in: ['PENDING', 'LOCKED'] },
    },
  });

  if (pendingOrLocked.length === 0) return 0;

  const overBalls = await prisma.ball.findMany({
    where: { matchId, cycleNumber, innings, over },
  });
  const actualRuns = overBalls.reduce((sum, b) => sum + b.totalRuns, 0);

  for (const pred of pendingOrLocked) {
    const scored = scorePredictionBucket(pred.bucket as '0-5' | '6-10' | '11+', actualRuns);

    await prisma.$transaction(async (tx) => {
      const updated = await tx.prediction.updateMany({
        where: { id: pred.id, status: { in: ['PENDING', 'LOCKED'] } },
        data: {
          status: 'SCORED',
          actualRuns,
          pointsAwarded: scored.points,
          scoredAt: new Date(),
        },
      });
      if (updated.count === 0) return;

      const existingLb = await tx.leaderboard.findUnique({
        where: { userId_matchId: { userId: pred.userId, matchId } },
      });

      const nextStreak =
        scored.points > 0 ? (existingLb?.currentStreak ?? 0) + 1 : 0;
      const nextBest = Math.max(existingLb?.bestStreak ?? 0, nextStreak);

      await tx.leaderboard.upsert({
        where: { userId_matchId: { userId: pred.userId, matchId } },
        update: {
          totalPoints: { increment: scored.points },
          totalPredictions: { increment: 1 },
          exactMatches: { increment: scored.outcome === 'EXACT' ? 1 : 0 },
          adjacentMatches: { increment: scored.outcome === 'ADJACENT' ? 1 : 0 },
          currentStreak: nextStreak,
          bestStreak: nextBest,
        },
        create: {
          userId: pred.userId,
          matchId,
          totalPoints: scored.points,
          totalPredictions: 1,
          exactMatches: scored.outcome === 'EXACT' ? 1 : 0,
          adjacentMatches: scored.outcome === 'ADJACENT' ? 1 : 0,
          currentStreak: nextStreak,
          bestStreak: nextBest,
        },
      });

      if (scored.outcome === 'EXACT') {
        await tx.userAchievement
          .upsert({
            where: { userId_code: { userId: pred.userId, code: 'BULLSEYE_10' } },
            update: {},
            create: {
              userId: pred.userId,
              code: 'BULLSEYE_10',
              title: 'Exact Call',
              description: 'Nailed an exact over runs prediction for 10 points.',
              icon: 'target',
            },
          })
          .catch(() => {});
      }

      if (nextStreak >= 3) {
        await tx.userAchievement
          .upsert({
            where: { userId_code: { userId: pred.userId, code: 'STREAK_3' } },
            update: {},
            create: {
              userId: pred.userId,
              code: 'STREAK_3',
              title: 'Hot Streak',
              description: 'Hit 3 scoring predictions in a row.',
              icon: 'flame',
            },
          })
          .catch(() => {});
      }
    });
  }

  return pendingOrLocked.length;
}

export async function getMatchLeaderboard(matchId: string, userId?: string) {
  const prisma = getPrisma();
  const entries = await prisma.leaderboard.findMany({
    where: { matchId },
    include: {
      user: { select: { id: true, name: true, avatarUrl: true } },
    },
    orderBy: [{ totalPoints: 'desc' }, { exactMatches: 'desc' }, { updatedAt: 'asc' }],
    take: 50,
  });

  const formatted = entries.map((e, idx) => ({
    rank: idx + 1,
    userId: e.userId,
    name: e.user.name,
    avatarUrl: e.user.avatarUrl,
    totalPoints: e.totalPoints,
    totalPredictions: e.totalPredictions,
    exactMatches: e.exactMatches,
    adjacentMatches: e.adjacentMatches,
    accuracyPct:
      e.totalPredictions > 0
        ? Math.round(((e.exactMatches + e.adjacentMatches) / e.totalPredictions) * 100)
        : 0,
    currentStreak: e.currentStreak,
    bestStreak: e.bestStreak,
  }));

  let myPredictions: Awaited<ReturnType<typeof prisma.prediction.findMany>> = [];
  if (userId) {
    myPredictions = await prisma.prediction.findMany({
      where: { matchId, userId },
      orderBy: [{ cycleNumber: 'desc' }, { innings: 'desc' }, { over: 'desc' }],
      take: 30,
    });
  }

  return {
    leaderboard: formatted,
    myPredictions,
  };
}
