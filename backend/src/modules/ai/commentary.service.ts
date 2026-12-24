import type { Ball } from '@prisma/client';
import { getPrisma } from '../../database/prisma.js';
import { logger } from '../../config/logger.js';
import { getPubSub } from '../../services/pubsub.js';
import { generateWithAI } from './aiProvider.js';

const inFlightBalls = new Set<string>();

export function buildTemplateCommentary(ball: Ball): {
  textEn: string;
  textTe: string;
  textHi: string;
} {
  const { batsman, bowler, runs, extras, extraType, wicket, dismissalType } = ball;

  if (wicket) {
    const mode = dismissalType ?? 'out';
    return {
      textEn: `WICKET! ${bowler} strikes! ${batsman} departs (${mode}) after a dramatic delivery that shifts the momentum.`,
      textTe: `వికెట్! ${bowler} అద్భుతమైన బంతితో ${batsman} ను (${mode}) అవుట్ చేశాడు!`,
      textHi: `विकेट! ${bowler} की शानदार गेंद पर ${batsman} (${mode}) आउट होकर पवेलियन लौटे!`,
    };
  }

  if (extraType === 'wide') {
    return {
      textEn: `Wide ball signalled! ${bowler} strays down the channel, ${extras} extra run${extras > 1 ? 's' : ''} added.`,
      textTe: `వైడ్ బంతి! ${bowler} లైన్ తప్పడంతో ${extras} అదనపు పరుగు లభించింది.`,
      textHi: `वाइड गेंद! ${bowler} लाइन से भटके और ${extras} अतिरिक्त रन मिले।`,
    };
  }

  if (extraType === 'no_ball') {
    return {
      textEn: `No-ball called against ${bowler}! ${runs > 0 ? `${batsman} cashes in for ${runs}!` : 'Free hit coming up next!'}`,
      textTe: `నో-బాల్! ${bowler} ఓవర్‌స్టెప్ చేయడంతో ఫ్రీ హిట్ అవకాశం వచ్చింది!`,
      textHi: `नो-बॉल! ${bowler} का पैर लाइन से बाहर, अगली गेंद पर फ्री हिट!`,
    };
  }

  if (runs === 6) {
    return {
      textEn: `MAXIMUM! ${batsman} launches ${bowler} high over the ropes for a towering SIX!`,
      textTe: `సిక్సర్! ${batsman} బ్యాట్ నుండి ${bowler} బౌలింగ్‌లో అద్భుతమైన సిక్స్!`,
      textHi: `शानदार छक्का! ${batsman} ने ${bowler} की गेंद को सीमा रेखा के पार भेजा!`,
    };
  }

  if (runs === 4) {
    return {
      textEn: `CRACKING FOUR! ${batsman} finds the gap with precision off ${bowler}.`,
      textTe: `బౌండరీ! ${batsman} అద్భుతమైన షాట్‌తో నాలుగు పరుగులు సాధించాడు.`,
      textHi: `लाजवाब चौका! ${batsman} ने ${bowler} की गेंद पर गैप ढूंढ निकाला।`,
    };
  }

  if (runs === 0) {
    return {
      textEn: `Tight bowling from ${bowler}, ${batsman} defends solidly for a dot ball.`,
      textTe: `${bowler} కట్టుదిట్టమైన బంతికి ${batsman} పరుగు తీయలేకపోయాడు.`,
      textHi: `${bowler} की सधी हुई गेंद, ${batsman} ने सम्मान दिया, कोई रन नहीं।`,
    };
  }

  return {
    textEn: `${batsman} works ${bowler} calmly into the gap for ${runs} run${runs > 1 ? 's' : ''}.`,
    textTe: `${batsman} ${bowler} బంతిని ఆడి ${runs} పరుగు${runs > 1 ? 'లు' : ''} తీసుకున్నాడు.`,
    textHi: `${batsman} ने ${bowler} की गेंद को हल्के हाथ से खेलकर ${runs} रन लिया।`,
  };
}

export function scheduleAICommentary(ball: Ball): void {
  if (inFlightBalls.has(ball.id)) return;
  inFlightBalls.add(ball.id);

  setImmediate(async () => {
    const start = Date.now();
    try {
      const prisma = getPrisma();
      const existing = await prisma.aICommentary.findUnique({ where: { ballId: ball.id } });
      if (existing) return;

      const template = buildTemplateCommentary(ball);
      let textEn = template.textEn;
      let provider = 'template_fallback';

      const aiRes = await generateWithAI({
        systemPrompt:
          'You are a crisp cricket TV commentator. Write ONE vivid 15-25 word commentary sentence using ONLY the provided delivery facts. Never mention any score, over total, or player not provided.',
        userPrompt: JSON.stringify({
          over: `${ball.over}.${ball.ball}`,
          batsman: ball.batsman,
          bowler: ball.bowler,
          runs: ball.runs,
          extras: ball.extras,
          extraType: ball.extraType,
          wicket: ball.wicket,
          dismissalType: ball.dismissalType,
          shotRegion: ball.shotRegion,
        }),
        temperature: 0.4,
        maxTokens: 70,
        timeoutMs: 3500,
      });

      if (aiRes) {
        textEn = aiRes.text;
        provider = aiRes.provider;
      }

      const created = await prisma.aICommentary.create({
        data: {
          ballId: ball.id,
          matchId: ball.matchId,
          seq: ball.seq,
          textEn,
          textTe: template.textTe,
          textHi: template.textHi,
          provider,
          latencyMs: Date.now() - start,
        },
      });

      await getPubSub().publish(`match:${ball.matchId}`, {
        type: 'ai_commentary',
        matchId: ball.matchId,
        seq: ball.seq,
        ballId: ball.id,
        textEn: created.textEn,
        textTe: created.textTe,
        textHi: created.textHi,
        provider: created.provider,
      });
    } catch (err) {
      logger.debug('Skipped duplicate or failed AI commentary job', {
        ballId: ball.id,
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      inFlightBalls.delete(ball.id);
    }
  });
}
