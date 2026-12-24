import { Router } from 'express';
import { getPrisma } from '../../database/prisma.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { logger } from '../../config/logger.js';
import { getPubSub } from '../../services/pubsub.js';
import { wsHub } from '../../websocket/wsHub.js';
import { getAIStats } from '../ai/aiProvider.js';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('ADMIN'));

adminRouter.get('/overview', async (_req, res, next) => {
  try {
    const prisma = getPrisma();
    const [matches, totalModeration, blockedModeration, recentBlocks, totalBalls, totalPredictions, totalChat] =
      await Promise.all([
        prisma.match.findMany({
          orderBy: { scheduledAt: 'asc' },
          select: {
            id: true,
            title: true,
            status: true,
            currentInnings: true,
            lastSeq: true,
            simulatorPaused: true,
            cycleNumber: true,
          },
        }),
        prisma.moderationLog.count(),
        prisma.moderationLog.count({ where: { blocked: true } }),
        prisma.moderationLog.findMany({
          where: { blocked: true },
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: { user: { select: { name: true, email: true } } },
        }),
        prisma.ball.count(),
        prisma.prediction.count(),
        prisma.chatMessage.count(),
      ]);

    const mem = process.memoryUsage();
    res.json({
      matches,
      websocket: wsHub.getMetrics(),
      pubsubMode: getPubSub().mode,
      ai: getAIStats(),
      moderation: {
        totalChecked: totalModeration,
        totalBlocked: blockedModeration,
        blockRatePct: totalModeration > 0 ? Number(((blockedModeration / totalModeration) * 100).toFixed(1)) : 0,
        recentBlocks,
      },
      totals: {
        balls: totalBalls,
        predictions: totalPredictions,
        chatMessages: totalChat,
      },
      system: {
        uptimeSeconds: Math.round(process.uptime()),
        rssMb: Math.round(mem.rss / 1024 / 1024),
        heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
        nodeVersion: process.version,
      },
      recentLogs: logger.getRecentLogs(40),
    });
  } catch (err) {
    next(err);
  }
});
