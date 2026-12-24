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

## 3. Scaling Strategy (50 Evaluator Clients → 100,000 Concurrent Fans)

1. **Horizontal WebSocket Nodes via Redis Pub/Sub**: Stateless API/WS pods subscribe to `match:<id>` channels on Redis (`REDIS_URL`). Each pod maintains local socket connections and fans out incoming Redis messages in memory.
2. **Read Replicas & Connection Pooling**: Live match scorecards and historical `/balls?since=` queries scale via PostgreSQL read replicas behind PgBouncer, while ball writes stay isolated to the primary writer inside short transactions.
3. **Edge Caching for Cold Catch-up**: Once an over finishes, immutable over JSON chunks can be cached in CDN/Redis so 100k reconnecting clients do not hit PostgreSQL simultaneously.
4. **Decoupled Async AI Workers**: AI commentary runs outside the critical delivery broadcast path (`setImmediate` locally, Redis Streams/Queues at 100k scale), ensuring zero LLM latency on score updates.
