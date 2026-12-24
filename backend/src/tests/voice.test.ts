import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { initDatabase, closeDatabase } from '../database/prisma.js';
import { initPubSub, closePubSub } from '../services/pubsub.js';
import { seedDatabase } from '../database/seed.js';
import { detectLanguageFromText, handleVoiceQuery } from '../modules/voice/voice.service.js';
import { REFUSAL_MESSAGE } from '../modules/ai/askMatch.service.js';

describe('KRIKBUZZ VOICE — Multilingual & Grandparent Mode Tests', () => {
  beforeAll(async () => {
    await initDatabase({ inMemory: true, pglitePort: 0 });
    await initPubSub();
    await seedDatabase();
  });

  afterAll(async () => {
    await closePubSub();
    await closeDatabase();
  });

  it('detects Telugu, Tenglish, Hinglish, Hindi, Tamil, Kannada, and English accurately', () => {
    expect(detectLanguageFromText('నాకు ఇండియా మ్యాచ్ స్కోర్ చెప్పు.')).toBe('te');
    expect(detectLanguageFromText('India score entha?')).toBe('te');
    expect(detectLanguageFromText('India ka score kitna hua hai?')).toBe('hinglish');
    expect(detectLanguageFromText('भारत का स्कोर कितना है?')).toBe('hi');
    expect(detectLanguageFromText('அடுத்த ஓவரில் யார் பந்து வீசுவார்?')).toBe('ta');
    expect(detectLanguageFromText('ಇಂಡಿಯಾ ಎಷ್ಟು ರನ್ ಮಾಡಿದೆ?')).toBe('kn');
    expect(detectLanguageFromText('Who took the last wicket?')).toBe('en');
  });

  it('answers Telugu and Tenglish score queries with verified DB stats and Grandparent simplicity', async () => {
    const res = await handleVoiceQuery({
      matchId: 'demo',
      transcript: 'నాకు ఇండియా మ్యాచ్ స్కోర్ చెప్పు.',
      preferredLanguage: 'auto',
      grandparentMode: true,
    });
    expect(res.replyLanguage).toBe('te');
    expect(res.answerText).toContain('భారత్');
    expect(res.answerText).toContain('పరుగులు');
    expect(res.verifiedData.runs).toBeTypeOf('number');
  });

  it('answers Kohli player lookup in Telugu without corrupting player name', async () => {
    const res = await handleVoiceQuery({
      matchId: 'demo',
      transcript: 'విరాట్ కోహ్లీ ఎన్ని పరుగులు చేశాడు?',
      preferredLanguage: 'te',
      grandparentMode: false,
    });
    expect(res.toolUsed).toBe('player_lookup');
    expect(res.answerText).toContain('Virat Kohli');
  });

  it('handles upcoming matches and unavailable stats safely without inventing numbers', async () => {
    const upcoming = await handleVoiceQuery({
      matchId: 'ind-aus-t20',
      transcript: 'India and Australia score entha?',
      preferredLanguage: 'en',
    });
    expect(upcoming.answerText.toLowerCase()).toContain('has not started');

    const refusal = await handleVoiceQuery({
      matchId: 'demo',
      transcript: 'What is the stadium ticket price tomorrow?',
      preferredLanguage: 'en',
    });
    expect(refusal.answerText).toBe(REFUSAL_MESSAGE);
  });
});
