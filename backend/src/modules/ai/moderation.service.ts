import { getPrisma } from '../../database/prisma.js';
import { AppError } from '../../middleware/errorHandler.js';
import { generateWithAI } from './aiProvider.js';

const BLOCKED_PATTERNS: Array<{ regex: RegExp; category: string }> = [
  { regex: /\b(fuck|fucking|motherfucker|bitch|asshole|bastard|cunt|dickhead|slut|whore|retard)\b/i, category: 'explicit_abuse' },
  { regex: /\b(kill\s+yourself|kys|go\s+die|i\s+will\s+kill|shoot\s+you|bomb\s+the)\b/i, category: 'threat' },
  { regex: /\b(madarchod|behenchod|bhosdike|chutiya|gandu|harami|kamina|kutte|saala)\b/i, category: 'hinglish_abuse' },
  { regex: /\b(lanjakodaka|lanja|donga\s+naa\s+kodaka|pooka|modda)\b/i, category: 'telugu_abuse' },
  { regex: /\b(terrorist|subhuman|vermin|lynch)\b/i, category: 'hate_speech' },
  { regex: /\b(you\s+are\s+(stupid|idiot|moron|trash|loser|pathetic)|shut\s+up\s+idiot)\b/i, category: 'harassment' },
];

function normalizeForFilter(input: string): string {
  return input
    .toLowerCase()
    .replace(/[@4]/g, 'a')
    .replace(/[3]/g, 'e')
    .replace(/[1!|]/g, 'i')
    .replace(/[0]/g, 'o')
    .replace(/[$5]/g, 's')
    .replace(/[*._-]+/g, '');
}

export interface ModerationResult {
  allowed: boolean;
  reason?: string;
  provider: string;
}

export async function moderateChatMessage(text: string): Promise<ModerationResult> {
  const cleaned = text.trim();
  if (!cleaned) {
    return { allowed: false, reason: 'Message cannot be empty', provider: 'rules' };
  }

  const normalized = normalizeForFilter(cleaned);
  for (const { regex, category } of BLOCKED_PATTERNS) {
    if (regex.test(cleaned) || regex.test(normalized)) {
      return {
        allowed: false,
        reason: `Blocked by safety policy (${category})`,
        provider: 'rules_failsafe',
      };
    }
  }

  const aiResult = await generateWithAI({
    systemPrompt:
      'You are a strict live sports chat safety moderator. Detect personal attacks, hate speech, violent threats, harassment, or explicit abusive language in any language (English, Hindi, Telugu, Tamil, Kannada, Hinglish). Normal passionate sports banter ("Kohli is on fire!", "bad bowling", "SL will win") is ALLOWED. Reply ONLY with valid JSON: {"allowed": true|false, "reason": "short reason"}.',
    userPrompt: `Message: "${cleaned.slice(0, 400)}"`,
    temperature: 0,
    maxTokens: 80,
    timeoutMs: 2500,
  });

  if (aiResult) {
    try {
      const jsonMatch = aiResult.text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]) as { allowed?: boolean; reason?: string };
        if (parsed.allowed === false) {
          return {
            allowed: false,
            reason: parsed.reason ?? 'Flagged by AI moderation',
            provider: aiResult.provider,
          };
        }
        return { allowed: true, provider: aiResult.provider };
      }
    } catch {
      // Fall back safely to rules approval since deterministic rules already passed
    }
  }

  return { allowed: true, provider: 'rules_failsafe' };
}

export async function moderateAndRecord(
  matchId: string,
  userId: string,
  text: string
): Promise<ModerationResult> {
  const result = await moderateChatMessage(text);
  const prisma = getPrisma();

  await prisma.moderationLog
    .create({
      data: {
        matchId,
        userId,
        blocked: !result.allowed,
        reason: result.reason ?? null,
        provider: result.provider,
      },
    })
    .catch(() => {});

  if (!result.allowed) {
    throw new AppError(
      422,
      'Your message was blocked by Krikbuzz AI Moderation for violating community guidelines.',
      'MODERATION_REJECTED',
      { reason: result.reason, provider: result.provider }
    );
  }

  return result;
}
