import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { getPrisma } from '../../database/prisma.js';
import { AppError } from '../../middleware/errorHandler.js';
import { signToken } from '../../middleware/auth.js';

export const signupSchema = z.object({
  email: z.string().trim().email('Valid email is required').max(180),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  avatarUrl: z.string().url().max(400).optional().nullable(),
  preferredLanguage: z.enum(['en', 'te', 'hi', 'ta', 'kn', 'hinglish']).optional(),
  silentMode: z.boolean().optional(),
  grandparentMode: z.boolean().optional(),
});

function sanitizeUser(user: {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  role: 'FAN' | 'ADMIN';
  preferredLanguage: string;
  silentMode: boolean;
  grandparentMode: boolean;
  createdAt: Date;
}) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl,
    role: user.role,
    preferredLanguage: user.preferredLanguage,
    silentMode: user.silentMode,
    grandparentMode: user.grandparentMode,
    createdAt: user.createdAt,
  };
}

export async function signupUser(input: z.infer<typeof signupSchema>) {
  const prisma = getPrisma();
  const normalizedEmail = input.email.toLowerCase();

  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) {
    throw new AppError(409, 'Email is already registered', 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  // Role is always FAN on public signup — never trust client-supplied role
  const user = await prisma.user.create({
    data: {
      email: normalizedEmail,
      passwordHash,
      name: input.name,
      role: 'FAN',
      avatarUrl: `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(input.name)}&backgroundColor=151f29&textColor=b8f55b`,
    },
  });

  await prisma.userAchievement.create({
    data: {
      userId: user.id,
      code: 'ROOKIE_FAN',
      title: 'Krikbuzz Rookie',
      description: 'Joined the Krikbuzz Live cricket universe.',
      icon: 'trophy',
    },
  }).catch(() => {});

  const token = signToken({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  });

  return { token, user: sanitizeUser(user) };
}

export async function loginUser(input: z.infer<typeof loginSchema>) {
  const prisma = getPrisma();
  const normalizedEmail = input.email.toLowerCase();

  const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (!user) {
    throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const matches = await bcrypt.compare(input.password, user.passwordHash);
  if (!matches) {
    throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const token = signToken({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  });

  return { token, user: sanitizeUser(user) };
}

export async function getUserProfile(userId: string) {
  const prisma = getPrisma();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      favourites: true,
      achievements: { orderBy: { earnedAt: 'desc' } },
      leaderboardEntries: {
        include: { match: { select: { id: true, title: true, teamAShort: true, teamBShort: true } } },
      },
      predictions: {
        orderBy: { createdAt: 'desc' },
        take: 25,
      },
      _count: {
        select: { chatMessages: true, predictions: true },
      },
    },
  });
  if (!user) {
    throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
  }
  return {
    ...sanitizeUser(user),
    favourites: user.favourites,
    achievements: user.achievements,
    leaderboardEntries: user.leaderboardEntries,
    recentPredictions: user.predictions,
    stats: {
      chatMessagesCount: user._count.chatMessages,
      totalPredictionsCount: user._count.predictions,
      totalPoints: user.leaderboardEntries.reduce((acc, e) => acc + e.totalPoints, 0),
    },
  };
}

export async function updateUserProfile(userId: string, data: z.infer<typeof updateProfileSchema>) {
  const prisma = getPrisma();
  const user = await prisma.user.update({
    where: { id: userId },
    data,
  });
  return sanitizeUser(user);
}

export async function toggleFavouriteTeam(userId: string, teamShort: string, teamName: string) {
  const prisma = getPrisma();
  const existing = await prisma.userFavourite.findUnique({
    where: { userId_teamShort: { userId, teamShort } },
  });
  if (existing) {
    await prisma.userFavourite.delete({ where: { id: existing.id } });
    return { favourited: false, teamShort };
  }
  await prisma.userFavourite.create({
    data: { userId, teamShort, teamName },
  });
  return { favourited: true, teamShort };
}
