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

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [REST API Contract](docs/API.md)
- [WebSocket & Replay Protocol](docs/WEBSOCKET.md)
- [AI Guardrails](docs/AI_GUARDRAILS.md)
- [Load Testing](docs/LOAD_TESTING.md)
