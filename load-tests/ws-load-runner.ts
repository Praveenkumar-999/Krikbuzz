import http from 'node:http';
import { WebSocket } from 'ws';
import { initDatabase, closeDatabase } from '../backend/src/database/prisma.js';
import { initPubSub, closePubSub } from '../backend/src/services/pubsub.js';
import { seedDatabase } from '../backend/src/database/seed.js';
import { createApp } from '../backend/src/app.js';
import { wsHub } from '../backend/src/websocket/wsHub.js';
import { generateNextBall } from '../backend/src/modules/simulator/ballSimulator.js';

interface ClientMetrics {
  id: number;
  receivedSeqs: number[];
  latenciesMs: number[];
  duplicates: number;
  gaps: number;
}

async function runLoadTest() {
  const CLIENT_COUNT = 55; // >= 50 concurrent evaluator clients
  const BROADCAST_ROUNDS = 10;

  await initDatabase({ inMemory: true, pglitePort: 0 });
  await initPubSub();
  await seedDatabase({ forceDemo: true });

  const app = createApp();
  const server = http.createServer(app);
  wsHub.attach(server);

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const port = (server.address() as { port: number }).port;

  console.log(`\n🚀 Starting 55-client WebSocket load & reconnect benchmark on port ${port}...`);

  const clients: Array<{ ws: WebSocket; metrics: ClientMetrics }> = [];
  const ballSentAt = new Map<number, number>();

  // Connect 50 live clients + 5 reconnecting clients starting from since=5
  await Promise.all(
    Array.from({ length: CLIENT_COUNT }, (_, idx) => {
      const sinceParam = idx >= 50 ? '&since=5' : '';
      return new Promise<void>((resolve, reject) => {
        const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?matchId=demo${sinceParam}`);
        const metrics: ClientMetrics = {
          id: idx,
          receivedSeqs: [],
          latenciesMs: [],
          duplicates: 0,
          gaps: 0,
        };
        ws.on('message', (raw) => {
          const msg = JSON.parse(raw.toString()) as { type: string; seq?: number };
          if (msg.type === 'ball' && msg.seq !== undefined) {
            const sent = ballSentAt.get(msg.seq);
            if (sent !== undefined) {
              metrics.latenciesMs.push(Date.now() - sent);
            }
            const prev = metrics.receivedSeqs[metrics.receivedSeqs.length - 1];
            if (metrics.receivedSeqs.includes(msg.seq)) {
              metrics.duplicates += 1;
            }
            if (prev !== undefined && msg.seq !== prev + 1) {
              metrics.gaps += 1;
            }
            metrics.receivedSeqs.push(msg.seq);
          }
        });
        ws.on('open', () => {
          clients.push({ ws, metrics });
          resolve();
        });
        ws.on('error', reject);
      });
    })
  );

  // Allow initial catchup frames to settle
  await new Promise((r) => setTimeout(r, 400));

  const generatedSeqs: number[] = [];
  for (let i = 0; i < BROADCAST_ROUNDS; i++) {
    const startTs = Date.now();
    const ball = await generateNextBall('demo', { force: true });
    if (ball) {
      ballSentAt.set(ball.seq, startTs);
      generatedSeqs.push(ball.seq);
    }
    await new Promise((r) => setTimeout(r, 120));
  }

  // Wait for fan-out completion
  await new Promise((r) => setTimeout(r, 600));

  // Simulate mid-stream disconnect & reconnect on 5 clients
  const reconnectTargets = clients.slice(0, 5);
  const droppedAtSeq = generatedSeqs[generatedSeqs.length - 3];
  for (const target of reconnectTargets) {
    target.ws.close();
  }
  await new Promise((r) => setTimeout(r, 150));

  const extraBall = await generateNextBall('demo', { force: true });
  if (extraBall) {
    ballSentAt.set(extraBall.seq, Date.now());
    generatedSeqs.push(extraBall.seq);
  }

  const recoveredCounts: number[] = [];
  await Promise.all(
    reconnectTargets.map(
      () =>
        new Promise<void>((resolve, reject) => {
          const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?matchId=demo&since=${droppedAtSeq}`);
          const seqs: number[] = [];
          ws.on('message', (raw) => {
            const msg = JSON.parse(raw.toString()) as { type: string; seq?: number };
            if (msg.type === 'ball' && msg.seq !== undefined) seqs.push(msg.seq);
            if (msg.type === 'catchup_complete') {
              recoveredCounts.push(seqs.length);
              ws.close();
              resolve();
            }
          });
          ws.on('error', reject);
        })
    )
  );

  // Aggregate results
  const allLatencies = clients.flatMap((c) => c.metrics.latenciesMs).sort((a, b) => a - b);
  const totalDuplicates = clients.reduce((s, c) => s + c.metrics.duplicates, 0);
  const totalGaps = clients.reduce((s, c) => s + c.metrics.gaps, 0);
  const p50 = allLatencies[Math.floor(allLatencies.length * 0.5)] ?? 0;
  const p95 = allLatencies[Math.floor(allLatencies.length * 0.95)] ?? 0;
  const maxLat = allLatencies[allLatencies.length - 1] ?? 0;
  const mem = process.memoryUsage();

  const summary = {
    concurrentClients: CLIENT_COUNT,
    broadcastRounds: BROADCAST_ROUNDS + 1,
    totalDeliveriesObserved: clients.reduce((s, c) => s + c.metrics.receivedSeqs.length, 0),
    duplicateEvents: totalDuplicates,
    missingOrOutOfOrderSequences: totalGaps,
    reconnectRecoveryClients: recoveredCounts.length,
    reconnectBallsRecoveredEach: recoveredCounts,
    latencyMs: { p50, p95, max: maxLat },
    serverMemoryMb: {
      rss: Math.round(mem.rss / 1024 / 1024),
      heapUsed: Math.round(mem.heapUsed / 1024 / 1024),
    },
  };

  console.log('\n📊 LOAD TEST RESULTS:\n' + JSON.stringify(summary, null, 2));

  for (const c of clients) {
    if (c.ws.readyState === WebSocket.OPEN) c.ws.close();
  }
  await wsHub.close();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await closePubSub();
  await closeDatabase();

  if (totalDuplicates > 0 || totalGaps > 0) {
    process.exit(1);
  }
}

runLoadTest().catch((err) => {
  console.error('Load test failed:', err);
  process.exit(1);
});
