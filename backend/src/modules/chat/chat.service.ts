import { z } from 'zod';
import { getPrisma } from '../../database/prisma.js';
import { AppError } from '../../middleware/errorHandler.js';
import { getPubSub } from '../../services/pubsub.js';
import { moderateAndRecord } from '../ai/moderation.service.js';
import { getSquad } from '../matches/squads.js';

export const postChatSchema = z.object({
  text: z.string().trim().min(1, 'Message cannot be empty').max(400, 'Message max length is 400 characters'),
  room: z.string().trim().min(1).max(20).optional(),
});

export async function getMatchChat(matchId: string, room = 'ALL') {
  const prisma = getPrisma();
  const match = await prisma.match.findUnique({ where: { id: matchId } });
  if (!match) {
    throw new AppError(404, 'Match not found', 'MATCH_NOT_FOUND');
  }

  const messages = await prisma.chatMessage.findMany({
    where: {
      matchId,
      moderationStatus: 'APPROVED',
      ...(room !== 'ALL' ? { room } : {}),
    },
    include: {
      user: { select: { id: true, name: true, avatarUrl: true, role: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 60,
  });

  // Compute Fan Pulse (strictly labeled fan sentiment)
  const allRecent = await prisma.chatMessage.findMany({
    where: { matchId, moderationStatus: 'APPROVED' },
    orderBy: { createdAt: 'desc' },
    take: 150,
  });

  const squadA = getSquad(match.teamAShort);
  const squadB = getSquad(match.teamBShort);
  const matchPlayerTokens = Array.from(
    new Set(
      [...squadA.batters, ...squadA.bowlers, ...squadB.batters, ...squadB.bowlers].map((full) => {
        const parts = full.split(/\s+/);
        return { label: full, token: (parts[parts.length - 1] ?? full).toLowerCase(), fullLower: full.toLowerCase() };
      })
    )
  );
  const playerMentions: Record<string, number> = {};
  const reactionTotals: Record<string, number> = { '🔥': 0, '🏏': 0, '👏': 0, '😱': 0, '💯': 0 };
  let teamASupport = 0;
  let teamBSupport = 0;

  for (const m of allRecent) {
    const lower = m.text.toLowerCase();
    for (const p of matchPlayerTokens) {
      if (lower.includes(p.fullLower) || (p.token.length >= 4 && lower.includes(p.token))) {
        playerMentions[p.label] = (playerMentions[p.label] ?? 0) + 1;
      }
    }
    if (m.room === match.teamAShort || lower.includes(match.teamAName.toLowerCase()) || lower.includes(match.teamAShort.toLowerCase())) {
      teamASupport += 1;
    }
    if (m.room === match.teamBShort || lower.includes(match.teamBName.toLowerCase()) || lower.includes(match.teamBShort.toLowerCase())) {
      teamBSupport += 1;
    }
    const rx = (m.reactions as Record<string, number>) ?? {};
    for (const [emoji, count] of Object.entries(rx)) {
      reactionTotals[emoji] = (reactionTotals[emoji] ?? 0) + Number(count || 0);
    }
  }

  const sortedPlayers = Object.entries(playerMentions).sort((a, b) => b[1] - a[1]);
  const totalSupport = teamASupport + teamBSupport;

  return {
    messages: messages.reverse(),
    fanPulse: {
      isFanSentimentOnly: true,
      disclaimer: 'Fan sentiment reflects live chat discussions, not match win probability.',
      mostDiscussedPlayer: sortedPlayers[0]?.[0] ?? 'Awaiting player buzz',
      mostDiscussedCount: sortedPlayers[0]?.[1] ?? 0,
      popularReactions: Object.entries(reactionTotals)
        .map(([emoji, count]) => ({ emoji, count }))
        .sort((a, b) => b.count - a.count),
      teamSupport: {
        [match.teamAShort]: totalSupport > 0 ? Math.round((teamASupport / totalSupport) * 100) : 62,
        [match.teamBShort]: totalSupport > 0 ? Math.round((teamBSupport / totalSupport) * 100) : 38,
      },
      trendingTopics: ['Powerplay Surge', 'Death Bowling', 'Over Predictor'],
    },
  };
}

export async function postChatMessage(
  userId: string,
  matchId: string,
  input: z.infer<typeof postChatSchema>
) {
  const prisma = getPrisma();
  const match = await prisma.match.findUnique({ where: { id: matchId } });
  if (!match) {
    throw new AppError(404, 'Match not found', 'MATCH_NOT_FOUND');
  }

  // Enforce strict 5 messages per 10 seconds rate limit per user
  const rate = await getPubSub().checkRateLimit(`chat:rl:${userId}`, 5, 10);
  if (!rate.allowed) {
    throw new AppError(
      429,
      `Rate limit exceeded: max 5 messages per 10 seconds. Wait ${rate.retryAfterSeconds}s.`,
      'CHAT_RATE_LIMITED',
      { retryAfterSeconds: rate.retryAfterSeconds }
    );
  }

  // Moderate BEFORE storing or broadcasting (throws HTTP 422 on abusive content)
  const moderation = await moderateAndRecord(matchId, userId, input.text);

  const room = input.room ?? 'ALL';
  const created = await prisma.chatMessage.create({
    data: {
      matchId,
      userId,
      room,
      text: input.text,
      moderationStatus: 'APPROVED',
      moderationProvider: moderation.provider,
      reactions: {},
    },
    include: {
      user: { select: { id: true, name: true, avatarUrl: true, role: true } },
    },
  });

  await prisma.userAchievement
    .upsert({
      where: { userId_code: { userId, code: 'STADIUM_VOICE' } },
      update: {},
      create: {
        userId,
        code: 'STADIUM_VOICE',
        title: 'Stadium Roar',
        description: 'Joined the moderated live fan stadium discussion.',
        icon: 'message-square',
      },
    })
    .catch(() => {});

  await getPubSub().publish(`match:${matchId}`, {
    type: 'chat',
    matchId,
    message: created,
  });

  return created;
}

export async function addChatReaction(matchId: string, messageId: string, emoji: string) {
  const allowed = ['🔥', '🏏', '👏', '😱', '💯'];
  if (!allowed.includes(emoji)) {
    throw new AppError(400, 'Unsupported reaction emoji', 'INVALID_REACTION');
  }

  const prisma = getPrisma();
  const msg = await prisma.chatMessage.findFirst({ where: { id: messageId, matchId } });
  if (!msg) {
    throw new AppError(404, 'Message not found', 'NOT_FOUND');
  }

  const current = (msg.reactions as Record<string, number>) ?? {};
  const next = { ...current, [emoji]: (Number(current[emoji]) || 0) + 1 };

  const updated = await prisma.chatMessage.update({
    where: { id: msg.id },
    data: { reactions: next },
  });

  await getPubSub().publish(`match:${matchId}`, {
    type: 'chat_reaction',
    matchId,
    messageId,
    reactions: next,
  });

  return updated;
}
