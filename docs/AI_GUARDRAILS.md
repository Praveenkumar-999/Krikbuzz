# KRIKBUZZ LIVE — AI Guardrails & Grounding Architecture

## 1. Grounded "Ask the Match" & Voice Pipeline
LLMs never receive free-form database access or raw SQL generation rights.

```
User Question / Voice Transcript
  → Language Detection (te | en | hi | ta | kn | hinglish)
  → Question Classification (Rule + Intent Classifier)
  → Parameterized Prisma Query Tool (top_scorer, highest_strike_rate, best_economy, most_wickets,
     boundaries, over_by_over, partnerships, required_run_rate, player_lookup, team_score)
  → Pure TypeScript Calculation (cricketEngine.ts)
  → Numeric Verification Check (all numbers in AI phrasing must exist in verifiedData)
  → Localized & Grandparent-Mode Response (or Explicit Refusal)
```

### Mandatory Refusal Policy
When a question asks for information absent from verified match records (e.g., weather forecasts, ticket prices, historical career records, betting odds), the service deterministically returns:
> `"I don't have enough verified match data to answer that accurately."`

## 2. Non-Blocking Asynchronous AI Commentary
- Every ball broadcast publishes immediately over Pub/Sub/WebSocket upon DB commit.
- `scheduleAICommentary(ball)` runs detached via `setImmediate` with an in-flight deduplication set and `AICommentary.ballId` unique DB constraint.
- If Gemini, Groq, and OpenRouter are unavailable or time out (3.5s budget), multilingual template fallbacks (`textEn`, `textTe`, `textHi`) persist seamlessly.

## 3. Fail-Safe Chat Moderation
- **Stage 1 (Zero-Latency Rules)**: Normalizes leetspeak and blocks explicit profanity, personal harassment, hate speech, and violent threats across English, Hinglish, and Telugu immediately.
- **Stage 2 (AI Safety Check)**: When an AI key is configured, evaluates nuanced toxicity with a 2.5s timeout while permitting passionate cricket banter.
- **Fail-Safe Behavior**: Rejected messages always return **HTTP 422**, log to `ModerationLog`, and are never stored in `ChatMessage` or emitted over WebSocket.
