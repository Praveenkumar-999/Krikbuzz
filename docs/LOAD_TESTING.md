# KRIKBUZZ LIVE — Load Testing & Performance Report

## 1. Test Environment & Scripts
- **Automated Node/WebSocket Benchmark**: `load-tests/ws-load-runner.ts` (`npm run load-test`)
- **k6 Reference Script**: `load-tests/ws-load.k6.js` (for external k6 CLI runs against deployed endpoints)

## 2. Verified Benchmark Results (55 Concurrent Clients)

Executed directly against `WebSocketHub` + `ballSimulator` + embedded PostgreSQL (`PGlite`):

```json
{
  "concurrentClients": 55,
  "broadcastRounds": 11,
  "totalDeliveriesObserved": 685,
  "duplicateEvents": 0,
  "missingOrOutOfOrderSequences": 0,
  "reconnectRecoveryClients": 5,
  "reconnectBallsRecoveredEach": [3, 3, 3, 3, 3],
  "latencyMs": {
    "p50": 30,
    "p95": 41,
    "max": 42
  },
  "serverMemoryMb": {
    "rss": 423,
    "heapUsed": 47
  }
}
```

### Key Observations
- **Latency**: Sub-50ms end-to-end fan-out (`p50 = 30ms`, `p95 = 41ms`, `max = 42ms`) across 55 concurrent WebSocket clients, well below the `< 1000ms` requirement.
- **Correctness**: `0` duplicate deliveries and `0` missing or out-of-order sequences across 685 delivered frames, including 5 initial catch-up clients (`since=5`) and 5 mid-stream disconnect/reconnect recovery clients.

## 3. Bottlenecks & Scaling Path to 100,000 Fans

1. **Single-Process Socket Descriptor & Event Loop Limit**: A single Node.js instance handles ~5k–15k active WebSockets cleanly before GC/JSON serialization CPU dominates.
   - **Solution**: Run multiple stateless backend pods behind a sticky/WebSocket-capable L7 load balancer (Nginx/Envoy/ALB) connected via **Redis Pub/Sub** (`REDIS_URL`).
2. **Database Catch-Up Burst on Mass Reconnect**: If 10,000 mobile users drop and reconnect simultaneously, `/ws?since=S` database queries could saturate primary DB connections.
   - **Solution**: Route catch-up reads to PostgreSQL read replicas behind PgBouncer and cache recent over chunks in Redis (`match:<id>:balls:recent`) so 99% of catch-up replays hit Redis RAM rather than PostgreSQL.
3. **Note on Capacity Claims**: Actual measured verification in this repository covers **55 concurrent clients**. Scaling to 100,000 concurrent fans requires the horizontally sharded Redis Pub/Sub + PostgreSQL read-replica deployment documented in [ARCHITECTURE.md](ARCHITECTURE.md).
