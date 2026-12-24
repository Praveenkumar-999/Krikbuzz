import { Router } from 'express';
import { z } from 'zod';
import { askMatchQuestion } from './askMatch.service.js';

export const askRouter = Router();

askRouter.post('/:id/ask', async (req, res, next) => {
  try {
    const body = z
      .object({
        question: z.string().trim().min(1, 'Question is required').max(500),
      })
      .parse(req.body);
    const result = await askMatchQuestion(String(req.params.id), body.question);
    res.json(result);
  } catch (err) {
    next(err);
  }
});
