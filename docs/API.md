# KRIKBUZZ LIVE — REST API Reference

Base URL: `http://localhost:4000` (or proxied via Vite at `/api`)

## Health
- `GET /api/health` → `200 OK`: `{ "status": "ok" }`
- `GET /api/system/health` → `200 OK`: `{ "status": "ok", "pubsub": "memory|redis", "websocket": {...}, "uptimeSeconds": number }`

## Authentication
- `POST /api/auth/signup`
  - Body: `{ "email": "fan@example.com", "password": "Password123", "name": "Fan Name" }`
  - Returns `201 Created`: `{ "token": "...", "user": { "id", "email", "name", "role": "FAN", ... } }`
- `POST /api/auth/login`
  - Body: `{ "email": "fan@example.com", "password": "Password123" }`
  - Returns `200 OK`: `{ "token": "...", "user": {...} }`
- `GET /api/auth/me` (Bearer token) → User profile, achievements, favourites, stats.
- `PATCH /api/auth/me` (Bearer token) → Update name, preferredLanguage, silentMode, grandparentMode.
- `POST /api/auth/favourites` (Bearer token) → `{ "teamShort": "IND", "teamName": "India" }`.

## Matches & Match Memory
- `GET /api/matches` → `{ "matches": [...] }`
- `GET /api/matches/:id` → Complete scorecard, active batters/bowlers, `whatChanged`, `capsule`, `recentDeliveries`.
- `GET /api/matches/:id/balls?since=:seq` → `{ "balls": [...] }` ordered ascending where `seq > since`.
- `GET /api/matches/:id/catchup?since=:seq` → Missed ball counts, runs/wickets summary capsule.
- `POST /api/matches/:id/explain-ball` → `{ "seq": number, "language": "en|te|hi" }`.

## Predictions & Leaderboard
- `POST /api/matches/:id/predictions` (Bearer token)
  - Body: `{ "innings": 1, "over": 5, "bucket": "0-5" | "6-10" | "11+" }`
  - Errors: `409 OVER_LOCKED` if over started, `409 UNIQUE_CONSTRAINT_VIOLATION` on duplicate submission.
- `GET /api/matches/:id/leaderboard` (Optional Bearer token) → `{ "leaderboard": [...], "myPredictions": [...] }`.

## Fan Stadium Chat & Moderation
- `GET /api/matches/:id/chat?room=ALL|IND|SL` → `{ "messages": [...], "fanPulse": {...} }`.
- `POST /api/matches/:id/chat` (Bearer token)
  - Body: `{ "text": "...", "room": "ALL" }`
  - Errors: `422 MODERATION_REJECTED` for abusive content; `429 CHAT_RATE_LIMITED` beyond 5 msgs / 10s.
- `POST /api/matches/:id/chat/:messageId/react` (Bearer token) → `{ "emoji": "🔥|🏏|👏|😱|💯" }`.

## Grounded AI & Multilingual Voice
- `POST /api/matches/:id/ask` → `{ "question": "..." }` → `{ "answer": "...", "toolUsed": "...", "grounded": true, "verifiedData": {...} }`.
- `POST /api/voice/ask` → `{ "matchId": "demo", "transcript": "...", "preferredLanguage": "auto|te|en|hi|ta|kn|hinglish", "grandparentMode": true|false }`.
- `POST /api/voice/transcribe` (multipart `audio`) → Audio transcription via Gemini when configured, or `web_speech_fallback`.

## Admin Operations (Requires `ADMIN` Role; `403` for `FAN`)
- `POST /api/matches/:id/simulate` → `{ "action": "step|pause|resume|burst", "count": 1..20 }`.
- `GET /api/admin/overview` → WebSocket metrics, AI stats, moderation logs, system health.
