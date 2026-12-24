# KRIKBUZZ LIVE — Competition Evaluation Checklist & Walkthrough Reference

Interactive live check runner also available in the web app at **`/evaluation`**.

## 1. Scoring Rubric Matrix (100 Core + 30 Bonus Points)

| Area | Evaluation Focus | Max Points | Implemented Proof & Location |
| :--- | :--- | :---: | :--- |
| **Auth and roles** | Secure auth, roles on the server | 10 | `bcryptjs` password hashing, signed JWTs, hardcoded `role: 'FAN'` on public signup, server-side `requireRole('ADMIN')` guarding `POST /api/matches/:id/simulate` & `GET /api/admin/overview` (`401`/`403` tested in `backend/src/tests/api.test.ts`). |
| **Live feed and data model** | Sequenced balls, replay, correct scorecard | 12 | Transactional monotonic `Match.lastSeq` allocation, strictly ordered `GET /api/matches/:id/balls?since=:seq`, deterministic `computeInningsScorecard` & `getMatchStandings` in `backend/src/modules/matches/`, plus strict separation of live vs completed fixtures in UI search/ticker/home. |
| **Realtime** | 50+ clients on live link under 1s; reconnect replay | 20 | `WebSocketHub` (`/ws?matchId=...&since=...`) with Pub/Sub pre-subscription before PostgreSQL replay, `liveBuffer` gap-fill, monotonic dedup, heartbeats, backpressure guard, and verified 55-client load & reconnect suite (`load-tests/ws-load-runner.ts`). |
| **Predictions and leaderboard** | Locking, scoring, no double predictions | 15 | PostgreSQL unique constraint `@@unique([userId, matchId, cycleNumber, innings, over])`, server-side over-start lock (`HTTP 409`), and transaction-safe auto-scoring (`10` exact, `3` adjacent, `0` otherwise) + streaks. |
| **Fan chat** | Realtime, rate limit, AI moderation | 10 | Sliding-window limiter (`5 messages / 10s -> HTTP 429`), fail-safe regex + AI safety moderation rejecting abusive messages with `HTTP 422` before storage/broadcast, live rooms, reactions, and `Fan Pulse`. |
| **AI features** | Grounded commentary and answers, guardrails | 18 | Non-blocking async AI commentary with template fallback, strictly grounded `askMatch.service.ts` (parameterized Prisma queries + explicit refusal on missing data), `explain-ball`, and catch-up capsules. |
| **Engineering** | Contract tests, unit tests, docs, commits, UX | 15 | Vitest API contract, WebSocket race-condition, Voice, and Frontend Vitest suites; complete docs in `docs/`; clean git commits; responsive `shadcn/ui` + `Motion` + `Recharts` + real format-split player bios. |
| **Bonus** | Bonus features working live | +30 | Krikbuzz Voice multilingual speech companion (EN, TE, HI, TA, KN, Hinglish), Grandparent Simple Cricket Mode, PWA `manifest.webmanifest` + Service Worker offline scorecard cache, EN/TE localization, and shareable insight cards. |

---

## 2. Walkthrough Question Answers

### Q1: How does a reconnecting fan get missed balls (without gaps or duplicates)?
1. The client (`frontend/src/hooks/useMatchSocket.ts`) saves its highest processed `seq` in `lastSeqRef` + `localStorage['krik_seq_<matchId>']`.
2. On reconnect, it opens `/ws?matchId=<id>&since=<lastSeq>`.
3. On the server (`backend/src/websocket/wsHub.ts`), **before querying the database**, the socket subscribes to the Pub/Sub channel `match:<id>` in `mode = 'REPLAYING'`. Any new live ball emitted while replay queries execute enters `client.liveBuffer`.
4. The server clamps `startSeq = Math.min(since, match.lastSeq)` (protecting against stale client cursors), queries `Ball` rows where `seq > startSeq` ordered ascending, and streams them.
5. Before flipping atomically to `mode = 'LIVE'`, it drains and sorts `client.liveBuffer`, executes a gap query if `bufferedBall.seq > client.lastSentSeq + 1`, discards any `seq <= client.lastSentSeq` duplicates, and sends `catchup_complete` (triggering `GET /api/matches/:id/catchup` summary capsule).

### Q2: How do you stop the AI from inventing stats?
1. Neither Ask the Match (`backend/src/modules/ai/askMatch.service.ts`) nor Voice (`backend/src/modules/voice/voice.service.ts`) allows the model to invent SQL or answer open-ended factual questions from LLM weights.
2. Unsupported/out-of-scope questions (weather, ticket prices, betting odds, unindexed trivia) immediately short-circuit to `"I don't have enough verified match data to answer that accurately."`
3. Valid questions map to parameterized Prisma queries aggregated deterministically via `computeInningsScorecard()`.
4. Optional LLM phrasing layers receive **only pre-verified JSON objects**, never guessing player names, totals, or strike rates.

### Q3: What breaks first at 100,000 concurrent fans?
1. **Single-process WebSocket fan-out**: At ~5k–15k active connections on one Node process, JSON serialization CPU, per-socket event-loop overhead, and file descriptor limits dominate. **Mitigation**: Scale stateless WebSocket pods horizontally behind an L7 WebSocket-capable load balancer synchronized via **Redis Pub/Sub** (`REDIS_URL`).
2. **Reconnect Catch-up DB Thundering Herd**: Simultaneous `/ws?since=S` reconnect bursts hit PostgreSQL at once. **Mitigation**: Cache finished-over chunks / recent deliveries in Redis (`match:<id>:balls:recent`) and route cold catch-up reads to PostgreSQL read replicas behind PgBouncer.
3. **Synchronous LLM Rate Limits**: **Mitigation**: AI commentary already runs asynchronously off the critical ball-broadcast path with deterministic template fallback.
