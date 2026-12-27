# KRIKBUZZ LIVE — AI-Powered Real-Time Cricket Universe

**Tagline:** *Every Ball. Every Insight. Every Fan.*

KRIKBUZZ LIVE is a full-stack real-time cricket platform built with **React 19, TypeScript, Vite, Tailwind CSS, shadcn/ui, Motion, Recharts, Express 5, WebSockets, Prisma ORM, PostgreSQL, and Redis**.

## Features Implemented

- **Real-Time Match Centre (`/match/demo`)**: Sub-second WebSocket delivery stream for always-live India vs Sri Lanka (`demo`), realistic cricket rules (wides, no-balls, byes, leg-byes, strike rotation, innings chase & rollover), Aerial Pitch & Field Radar, Explain-This-Ball rules explainer, What Changed?, Wicket Impact Meter, and Catch-Up Capsules.
- **Match Memory**: Sequence-based recovery (`/ws?matchId=demo&since=:seq`) with atomic replay-to-live handoff, catch-up progress indicator, and missed-deliveries summary capsule.
- **Krikbuzz Voice (`/voice` + floating global assistant)**: Multilingual speech & text companion supporting **Telugu, English, Hindi, Tamil, Kannada, and Hinglish**, interruptible TTS, Live AI Radio commentary queue, and **Grandparent Mode (Simple Cricket Mode)** with large high-contrast typography and jargon-free explanations.
- **Ask the Match (`/ask`)**: Parameterized Prisma query tools with strict numeric verification and explicit refusal (`"I don't have enough verified match data to answer that accurately."`) when requested stats are unavailable.
- **Fan Predictor Arena (`/predictor`)**: Per-over `0-5`, `6-10`, `11+` predictions enforced with DB unique constraints, automatic lock on over start, automatic scoring (`10` / `3` / `0` pts), streaks, and live leaderboard.
- **Moderated Fan Stadium (`/stadium`)**: Team supporter rooms (`ALL`, `IND`, `SL`), reactions, 5 messages / 10 seconds rate limiting (`429`), AI + fail-safe abuse moderation (`422`), and Fan Pulse sentiment indicator.
- **Player Analytics (`/analytics`), Profile (`/profile`), & Admin Control (`/admin`)**.

## Local Setup

1. Copy environment variables:
   ```bash
   cp .env.example .env
   ```
   > By default, `.env.example` sets `DATABASE_MODE=pglite`, which starts an embedded PostgreSQL wire-protocol server (`@electric-sql/pglite`) automatically so zero external database setup is required locally. To use external PostgreSQL & Redis, set `DATABASE_MODE=postgres`, `DATABASE_URL=...`, and `REDIS_URL=...`.

2. Install dependencies & generate Prisma Client:
   ```bash
   npm install
   npm run db:generate
   ```

3. Start both backend (`http://localhost:4000`) and frontend (`http://localhost:5173`):
   ```bash
   npm run dev
   ```

4. Demo Accounts:
   - **Admin**: `admin@krikbuzz.live` / `Admin@123456`
   - **Fan**: `rahul@krikbuzz.live` / `Fan@123456`

## Running Tests & 55-Client Load Test

```bash
npm run test:backend
npm run test:frontend
npm run load-test
```

## Production Deployment (Docker Compose)

```bash
docker compose up --build -d
```
- Frontend & Reverse Proxy: `http://localhost:8080`
- Backend API & WebSocket: `http://localhost:4000`
- Managed PostgreSQL 16 + Redis 7 wired automatically with `prisma migrate deploy`.

## Live Links & Repository

- **Frontend + Serverless Live API (Vercel)**: https://krikbuzzscore.vercel.app
- **GitHub Repository**: https://github.com/Praveenkumar-999/Krikbuzz
- **Backend Host Note**: Vercel serves the live React/Vite SPA plus serverless `/api/health`, `/api/matches`, `/api/matches/[id]`, `/api/series`, `/api/sync/status`, `/api/voice/ask`, and `/api/matches/[id]/ask`. Full persistent WebSocket fan-out (`/ws`), PostgreSQL writes, predictions, chat, and simulator run via `backend/` (`docker compose up` or Railway/Render/Fly.io).

## Feature Status

| Requirement | Status | Notes |
| :--- | :---: | :--- |
| **M1** Auth & server-enforced roles (`FAN` / `ADMIN`) | Done | `bcryptjs` + JWT; tested in `backend/src/tests/api.test.ts` |
| **M2** Sequenced live feed & exact scorecard | Done | Transactional `Match.lastSeq`, legal-ball overs, RR |
| **M3** Realtime WebSocket (<1s) & reconnect replay | Done | Atomic `REPLAYING -> LIVE` handoff (`55`-client load test passed) |
| **M4** Over predictions, lock, scoring (`10`/`3`/`0`) & leaderboard | Done | DB unique constraint + over-start `409` lock |
| **M5** Fan chat, rate limit (`5/10s`), AI moderation (`422`) | Done | Sliding-window `429` + fail-safe + LLM `422` |
| **M6** Non-blocking AI commentary & grounded Ask the Match | Done | Template fallback + parameterized Prisma tools + refusal guard |
| **M7** Mobile UI, loading/empty/error states, a11y | Done | Responsive `shadcn/ui`, keyboard & ARIA labels |
| **G1** Multi-instance WebSocket scaling via Redis Pub/Sub | Done | Enabled automatically when `REDIS_URL` is configured |
| **G2** AI innings summary (3 highlights) | Done | Computed from stored deliveries on innings end |
| **Bonus** Wicket push alerts, offline PWA scorecard, Voice AI | Done | `sw.js` (`v2`), `manifest.webmanifest`, multilingual Gemini Voice AI |

## AI Usage Log

- **Tools used**: AI coding assistant (Antigravity / Gemini) for scaffolding, refactoring, test generation, and debugging; **Gemini 2.5 Flash API** at runtime for live cricket Q&A and Voice AI (with grounded live-feed context and deterministic fallbacks).
- **What was reviewed & verified manually / via tests**:
  - Audited all required REST/WS routes and Prisma constraints (`backend/src/tests/api.test.ts`, `voice.test.ts`, `websocket.test.ts` — `17/17` passed; `frontend/src/tests/frontend.test.tsx` — `2/2` passed).
  - Ran 55-client WebSocket load & reconnect test (`0` gaps, `0` duplicates, `p95: 46ms`).
  - Removed demo fixtures in live mode and wired dual-tier live feeds (`CricketData.org`, `ESPNcricinfo RSS`, `Cricbuzz RapidAPI`).
  - Audited git history (`0` secrets committed; `.env` and `.env.local` gitignored).
  - Diagnosed and fixed Vercel blank-screen service worker cache issue (`sw.js` v2 network-first navigations) and Matches dropdown scroll lock.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [REST API Contract](docs/API.md)
- [WebSocket & Replay Protocol](docs/WEBSOCKET.md)
- [AI Guardrails](docs/AI_GUARDRAILS.md)
- [Load Testing](docs/LOAD_TESTING.md)
