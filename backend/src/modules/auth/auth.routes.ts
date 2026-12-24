import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import {
  getUserProfile,
  loginSchema,
  loginUser,
  signupSchema,
  signupUser,
  toggleFavouriteTeam,
  updateProfileSchema,
  updateUserProfile,
} from './auth.service.js';

export const authRouter = Router();

authRouter.post('/signup', async (req, res, next) => {
  try {
    const parsed = signupSchema.parse(req.body);
    const result = await signupUser(parsed);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const parsed = loginSchema.parse(req.body);
    const result = await loginUser(parsed);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const profile = await getUserProfile(req.user!.id);
    res.json({ user: profile });
  } catch (err) {
    next(err);
  }
});

authRouter.patch('/me', requireAuth, async (req, res, next) => {
  try {
    const parsed = updateProfileSchema.parse(req.body);
    const user = await updateUserProfile(req.user!.id, parsed);
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/favourites', requireAuth, async (req, res, next) => {
  try {
    const body = z
      .object({
        teamShort: z.string().trim().min(2).max(10),
        teamName: z.string().trim().min(2).max(60),
      })
      .parse(req.body);
    const result = await toggleFavouriteTeam(req.user!.id, body.teamShort, body.teamName);
    res.json(result);
  } catch (err) {
    next(err);
  }
});
