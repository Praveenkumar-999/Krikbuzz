import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';

export type AIProviderName = 'gemini' | 'groq' | 'openrouter' | 'fallback';

interface AIStats {
  activeProvider: AIProviderName;
  totalCalls: number;
  fallbackCalls: number;
  errors: number;
  avgLatencyMs: number;
}

const stats = {
  totalCalls: 0,
  fallbackCalls: 0,
  errors: 0,
  totalLatencyMs: 0,
};

export function resolveConfiguredProvider(): AIProviderName {
  const pref = env.aiProvider.toLowerCase();
  if (pref === 'gemini' && env.geminiApiKey) return 'gemini';
  if (pref === 'groq' && env.groqApiKey) return 'groq';
  if (pref === 'openrouter' && env.openrouterApiKey) return 'openrouter';
  if (pref === 'fallback') return 'fallback';

  if (env.geminiApiKey) return 'gemini';
  if (env.groqApiKey) return 'groq';
  if (env.openrouterApiKey) return 'openrouter';
  return 'fallback';
}

export function getAIStats(): AIStats {
  return {
    activeProvider: resolveConfiguredProvider(),
    totalCalls: stats.totalCalls,
    fallbackCalls: stats.fallbackCalls,
    errors: stats.errors,
    avgLatencyMs: stats.totalCalls > 0 ? Math.round(stats.totalLatencyMs / stats.totalCalls) : 0,
  };
}

export interface GenerateTextOptions {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
}

export async function generateWithAI(
  opts: GenerateTextOptions
): Promise<{ text: string; provider: AIProviderName; latencyMs: number } | null> {
  const provider = resolveConfiguredProvider();
  if (provider === 'fallback') {
    stats.fallbackCalls += 1;
    return null;
  }

  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 6000);

  try {
    let text = '';
    if (provider === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.geminiModel)}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: opts.systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: opts.userPrompt }] }],
          generationConfig: {
            temperature: opts.temperature ?? 0.2,
            maxOutputTokens: opts.maxTokens ?? 300,
          },
        }),
      });
      if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';
    } else if (provider === 'groq') {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.groqApiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: env.groqModel,
          temperature: opts.temperature ?? 0.2,
          max_tokens: opts.maxTokens ?? 300,
          messages: [
            { role: 'system', content: opts.systemPrompt },
            { role: 'user', content: opts.userPrompt },
          ],
        }),
      });
      if (!res.ok) throw new Error(`Groq HTTP ${res.status}`);
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      text = data.choices?.[0]?.message?.content?.trim() ?? '';
    } else if (provider === 'openrouter') {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.openrouterApiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: env.openrouterModel,
          temperature: opts.temperature ?? 0.2,
          max_tokens: opts.maxTokens ?? 300,
          messages: [
            { role: 'system', content: opts.systemPrompt },
            { role: 'user', content: opts.userPrompt },
          ],
        }),
      });
      if (!res.ok) throw new Error(`OpenRouter HTTP ${res.status}`);
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      text = data.choices?.[0]?.message?.content?.trim() ?? '';
    }

    if (!text) return null;
    const latencyMs = Date.now() - start;
    stats.totalCalls += 1;
    stats.totalLatencyMs += latencyMs;
    return { text, provider, latencyMs };
  } catch (err) {
    stats.errors += 1;
    stats.fallbackCalls += 1;
    logger.warn('AI provider call failed, activating fallback', {
      provider,
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function transcribeAudioWithGemini(
  audioBuffer: Buffer,
  mimeType: string,
  hintLanguage?: string
): Promise<{ transcript: string; detectedLanguage: string } | null> {
  if (!env.geminiApiKey) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.geminiModel)}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Transcribe this cricket fan voice query accurately without altering player names (like Virat Kohli, Rohit Sharma, Bumrah, Hasaranga). Supported languages: Telugu (te), English (en), Hindi (hi), Tamil (ta), Kannada (kn), Hinglish (hinglish). Hint language: ${hintLanguage ?? 'auto'}. Reply ONLY with JSON: {"transcript":"...","detectedLanguage":"en|te|hi|ta|kn|hinglish"}`,
              },
              {
                inlineData: {
                  mimeType: mimeType || 'audio/webm',
                  data: audioBuffer.toString('base64'),
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    const parsed = JSON.parse(raw) as { transcript?: string; detectedLanguage?: string };
    if (!parsed.transcript) return null;
    return {
      transcript: parsed.transcript.trim(),
      detectedLanguage: parsed.detectedLanguage ?? hintLanguage ?? 'en',
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
