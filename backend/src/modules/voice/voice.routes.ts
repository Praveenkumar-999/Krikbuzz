import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { optionalAuth } from '../../middleware/auth.js';
import { getPrisma } from '../../database/prisma.js';
import { handleVoiceQuery, transcribeUploadedAudio } from './voice.service.js';

export const voiceRouter = Router();

// Memory-only storage: raw audio is NEVER persisted to disk
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

voiceRouter.post('/ask', optionalAuth, async (req, res, next) => {
  try {
    const body = z
      .object({
        matchId: z.string().default('demo'),
        transcript: z.string().trim().min(1, 'Voice transcript is required').max(500),
        preferredLanguage: z
          .enum(['auto', 'en', 'te', 'hi', 'ta', 'kn', 'hinglish'])
          .default('auto'),
        grandparentMode: z.boolean().default(false),
      })
      .parse(req.body);

    const result = await handleVoiceQuery(body);

    if (req.user) {
      getPrisma()
        .userAchievement.upsert({
          where: { userId_code: { userId: req.user.id, code: 'VOICE_EXPLORER' } },
          update: {},
          create: {
            userId: req.user.id,
            code: 'VOICE_EXPLORER',
            title: 'Krikbuzz Voice Pioneer',
            description: 'Asked the match a question using Krikbuzz Voice.',
            icon: 'mic',
          },
        })
        .catch(() => {});
    }

    res.json(result);
  } catch (err) {
    next(err);
  }
});

voiceRouter.post('/transcribe', upload.single('audio'), async (req, res, next) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'Audio file is required', code: 'AUDIO_MISSING' });
      return;
    }
    const hintLanguage = typeof req.body?.language === 'string' ? req.body.language : undefined;
    const result = await transcribeUploadedAudio(req.file.buffer, req.file.mimetype, hintLanguage);
    if (!result) {
      res.status(200).json({
        transcript: '',
        detectedLanguage: hintLanguage ?? 'en',
        provider: 'web_speech_fallback',
      });
      return;
    }
    res.json({ ...result, provider: 'gemini_live_stt' });
  } catch (err) {
    next(err);
  }
});
