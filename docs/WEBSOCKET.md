# KRIKBUZZ LIVE — WebSocket Protocol & Race-Condition Design

## 1. Endpoint
`ws://<host>/ws?matchId=<id>&since=<lastProcessedSeq>`

- `matchId`: Match identifier (defaults to `demo`).
- `since`: Optional integer cursor representing the last `seq` processed by the client.

## 2. Outbound Event Payloads

### Connection Handshake
```json
{ "type": "connected", "matchId": "demo", "since": 22, "currentSeq": 24, "connectedFans": 14 }
```

### Delivery (`ball`)
```json
{
  "type": "ball",
  "matchId": "demo",
  "seq": 23,
  "cycleNumber": 1,
  "innings": 1,
  "over": 3,
  "ball": 5,
  "isLegal": true,
  "batsman": "Virat Kohli",
  "nonStriker": "Suryakumar Yadav",
  "bowler": "Wanindu Hasaranga",
  "runs": 4,
  "extras": 0,
  "totalRuns": 4,
  "extraType": null,
  "wicket": false,
  "dismissalType": null,
  "dismissedPlayer": null,
  "commentary": "FOUR! Virat Kohli threads the needle...",
  "shotRegion": "cover",
  "timestamp": "2026-12-24T16:15:00.000Z"
}
```

### Catch-Up Markers
- `{ "type": "catchup_start", "matchId": "demo", "fromSeq": 23, "count": 2 }`
- `{ "type": "catchup_complete", "matchId": "demo", "lastSeq": 24, "missedCount": 2 }`

### Asynchronous Enrichments & Heartbeat
- `{ "type": "ai_commentary", "matchId": "demo", "seq": 23, "textEn": "...", "textTe": "...", "textHi": "...", "provider": "..." }`
- `{ "type": "chat", "matchId": "demo", "message": { ... } }`
- `{ "type": "heartbeat", "matchId": "demo", "lastSeq": 24, "connectedFans": 14, "ts": "..." }`

## 3. Solving the Replay-to-Live Race Condition

When a disconnected client reconnects with `?since=S`, a new live ball `S + K` can arrive while PostgreSQL is still streaming historical rows `[S + 1 .. S + K - 1]`.

Krikbuzz prevents missed or out-of-order deliveries through a **4-step atomic cursor protocol** inside `WebSocketHub.handleConnection`:

1. **Subscribe First**: The client initializes `mode = 'REPLAYING'`, `lastSentSeq = S`, and subscribes to `match:<id>` Pub/Sub **before** querying PostgreSQL. Any live `ball` arriving during replay is pushed to `client.liveBuffer`.
2. **Ascending DB Replay**: Query `Ball WHERE matchId = X AND seq > S ORDER BY seq ASC` and stream each ball monotonically while advancing `lastSentSeq`.
3. **Gap-Checked Buffer Drain**: Before switching to live mode, drain `client.liveBuffer` sorted ascending by `seq`:
   - Skip any ball with `seq <= client.lastSentSeq` (eliminates duplicates).
   - If `bufferedBall.seq > client.lastSentSeq + 1`, query PostgreSQL for `[lastSentSeq + 1, bufferedBall.seq - 1]` and emit those first (eliminates any micro-window gap).
4. **Atomic Single-Turn Flip**: Once `client.liveBuffer` is empty, flip `client.mode = 'LIVE'` synchronously within the Node.js event loop turn.
