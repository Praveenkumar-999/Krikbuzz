import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import {
  addChatReaction,
  getMatchChat,
  postChatMessage,
  postChatSchema,
} from './chat.service.js';

export const chatRouter = Router();

chatRouter.get('/:id/chat', async (req, res, next) => {
  try {
    const room = String(req.query.room ?? 'ALL');
    const result = await getMatchChat(String(req.params.id), room);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

chatRouter.post('/:id/chat', requireAuth, async (req, res, next) => {
  try {
    const parsed = postChatSchema.parse(req.body);
    const message = await postChatMessage(req.user!.id, String(req.params.id), parsed);
    res.status(201).json({ message });
  } catch (err) {
    next(err);
  }
});

chatRouter.post('/:id/chat/:messageId/react', requireAuth, async (req, res, next) => {
  try {
    const body = z.object({ emoji: z.string().min(1).max(8) }).parse(req.body);
    const message = await addChatReaction(String(req.params.id), String(req.params.messageId), body.emoji);
    res.json({ message });
  } catch (err) {
    next(err);
  }
});
