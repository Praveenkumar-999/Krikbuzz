# KRIKBUZZ LIVE — System Architecture

## 1. High-Level Topology

```
                        +---------------------------+
                        |   React 19 + Vite SPA     |
                        |  shadcn/ui • Motion • PWA |
                        +-------------+-------------+
                                      |
                    REST (/api/*)     |     WebSocket (/ws?matchId=...&since=...)
                                      v
                        +-------------+-------------+
                        |  Express 5 + WS Hub       |
                        |  Modular TypeScript API   |
                        +---+---------+---------+---+
                            |         |         |
         +------------------+         |         +------------------+
         v                            v                            v
+--------+--------+         +---------+---------+        +---------+---------+
|  PostgreSQL     |         |   Redis Pub/Sub   |        |  AI Providers     |
|  (Prisma ORM)   |         |  + Rate Limiting  |        | Gemini / Groq /   |
|  Transactions   |         |  (Memory fallback |        | OpenRouter +      |
|  Unique Seqs    |         |  for single-node) |        | Grounded Fallback |
+-----------------+         +-------------------+        +-------------------+
```

## 2. Core Modules

- **Auth (`backend/src/modules/auth`)**: `bcryptjs` password hashing, signed JWT authentication, strict server-side `FAN` / `ADMIN` RBAC. Public signup hardcodes `role = 'FAN'`.
- **Ball Simulator (`backend/src/modules/simulator/ballSimulator.ts`)**: Per-match mutex + PostgreSQL transaction incrementing `Match.lastSeq` atomically before persisting `Ball`. Prevents impossible cricket combinations, manages legal/illegal balls, strike rotation, bowler changes, innings breaks, chases, and continuous `demo` match cycling without resetting sequence numbers.
- **Cricket Engine (`backend/src/modules/matches/cricketEngine.ts`)**: Pure deterministic aggregation computing batter stats, bowler figures (excluding byes/leg-byes from bowler runs), partnerships, over-by-over summaries, *What Changed?* deltas, and Match Memory catch-up capsules directly from stored `Ball` rows.
- **WebSocket Hub (`backend/src/websocket/wsHub.ts`)**: Sub-second delivery fan-out with atomic replay-to-live handoff, sequence deduplication, heartbeat ping/pong, and socket `bufferedAmount` backpressure protection.
- **Predictor & Leaderboard (`backend/src/modules/predictions`)**: DB-enforced unique constraint `@@unique([userId, matchId, cycleNumber, innings, over])`, automatic lock as soon as ball 1 of the over is delivered, and atomic transaction scoring (`10` exact / `3` adjacent / `0` miss).
- **Fan Stadium & Moderation (`backend/src/modules/chat`, `moderation.service.ts`)**: Sliding-window rate limit (`5 msgs / 10s`) returning HTTP `429`, combined with deterministic fail-safe + LLM safety moderation rejecting abusive messages with HTTP `422` before persistence or broadcast.
- **Grounded AI & Krikbuzz Voice (`backend/src/modules/ai`, `backend/src/modules/voice`)**: Parameterized Prisma query tools prevent hallucinated statistics. Supports Telugu, English, Hindi, Tamil, Kannada, and Hinglish with Grandparent Simple Cricket Mode and interruptible speech.

## 3. Data Model Summary (`prisma/schema.prisma`)

| Model | Purpose | Key Constraints / Indexes |
| :--- | :--- | :--- |
| `User` | Fan & admin accounts, preferences, language, accessibility modes | `email @unique`, `role` enum (`FAN`/`ADMIN`) |
| `Match` | Match metadata, status, teams, `lastSeq`, `seriesId`, `source` | Primary key `id`, `source` separates real synced vs seed matches |
| `Innings` | Per-innings batting/bowling totals, legal balls, target, cycle | `@@unique([matchId, cycleNumber, inningsNumber])` |
| `Ball` | Immutable delivery ledger with `seq`, extras, wicket, `speedKmh` | `@@unique([matchId, seq])`, indexed on `(matchId, seq)` for fast replay |
| `Prediction` | Per-over bucket (`0-5`, `6-10`, `11+`), lock & scored points | `@@unique([userId, matchId, cycleNumber, innings, over])` |
| `Leaderboard` | Aggregated user points, accuracy %, current & best streaks | `@@unique([userId, matchId])` |
| `ChatMessage` | Moderated per-match fan room messages & reaction counts | Indexed on `(matchId, createdAt)`, blocked msgs never stored/broadcast |
| `AICommentary` | Async per-ball commentary (EN/TE/HI) & provider tag | `@@unique([matchId, seq])` prevents duplicate AI jobs |
| `UserFavourite` | Followed teams & players per user | `@@unique([userId, entityType, entityId])` |
| `UserAchievement` | Earned badges (predictor streaks, participation) | `@@unique([userId, badgeKey])` |

## 4. Key Trade-offs

| Decision | Benefit | Trade-off / Mitigation |
| :--- | :--- | :--- |
| **Vercel Frontend + Serverless Live API** vs single persistent host | Zero-cost fast edge hosting with real live scores & Gemini Voice AI on Vercel immediately | Serverless functions cannot hold long-lived `ws` connections or writable PGlite disk; full WebSocket/DB stack deploys via `backend/Dockerfile` + managed Postgres/Redis |
| **Pre-subscribed Pub/Sub + `liveBuffer` replay** | Eliminates the replay/live race condition (zero dropped or duplicate balls) | Slightly higher per-reconnect memory on the server while buffering in-flight deliveries |
| **Embedded PGlite default locally** | Zero-setup local Postgres wire-protocol DB for reviewers | Not for multi-instance production; switch to `DATABASE_MODE=postgres` + PgBouncer in production |
| **Parameterized Prisma tools for Ask the Match** | Prevents SQL injection and stops LLMs from inventing stats | Less open-ended than raw text-to-SQL; mitigated by live Gemini grounding + explicit refusal |
| **Async non-blocking AI commentary** | Ball broadcast latency stays sub-50ms regardless of LLM speed | Commentary may arrive 1–2s after the ball; deterministic template ensures immediate text |
| **Multi-tier live feed (Cricbuzz + CricketData + ESPN RSS)** | Unlimited free live scores even when a paid API hits quota | Free RSS lacks full ball-by-ball/batting tables; cooldown guards prevent quota lockouts |

## 5. Scaling Strategy (50 Evaluator Clients → 100,000 Concurrent Fans)

1. **Horizontal WebSocket Nodes via Redis Pub/Sub**: Stateless API/WS pods subscribe to `match:<id>` channels on Redis (`REDIS_URL`). Each pod maintains local socket connections and fans out incoming Redis messages in memory.
2. **Read Replicas & Connection Pooling**: Live match scorecards and historical `/balls?since=` queries scale via PostgreSQL read replicas behind PgBouncer, while ball writes stay isolated to the primary writer inside short transactions.
3. **Edge Caching for Cold Catch-up**: Once an over finishes, immutable over JSON chunks can be cached in CDN/Redis so 100k reconnecting clients do not hit PostgreSQL simultaneously.
4. **Decoupled Async AI Workers**: AI commentary runs outside the critical delivery broadcast path (`setImmediate` locally, Redis Streams/Queues at 100k scale), ensuring zero LLM latency on score updates.
