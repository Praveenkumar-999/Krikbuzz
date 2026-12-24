import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { initDatabase, closeDatabase } from '../database/prisma.js';
import { initPubSub, closePubSub } from '../services/pubsub.js';
import { seedDatabase } from '../database/seed.js';
import { createApp } from '../app.js';
import { wsHub } from '../websocket/wsHub.js';
import { generateNextBall } from '../modules/simulator/ballSimulator.js';

function connectWs(url: string) {
  return new Promise<{
    ws: WebSocket;
    messages: Array<Record<string, unknown>>;
  }>((resolve, reject) => {
    const ws = new WebSocket(url);
    const messages: Array<Record<string, unknown>> = [];
    ws.on('message', (data) => {
      messages.push(JSON.parse(data.toString()) as Record<string, unknown>);
    });
    ws.on('open', () => resolve({ ws, messages }));
    ws.on('error', reject);
  });
}

async function waitFor(predicate: () => boolean, timeoutMs = 4000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (predicate()) return;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error('Timed out waiting for WebSocket condition');
}

describe('KRIKBUZZ LIVE — WebSocket Replay, Ordering & Race-Condition Tests', () => {
  let server: http.Server;
  let port = 0;

  beforeAll(async () => {
    await initDatabase({ inMemory: true, pglitePort: 0 });
    await initPubSub();
    await seedDatabase();
    const app = createApp();
    server = http.createServer(app);
    wsHub.attach(server);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address() as { port: number };
        port = addr.port;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await wsHub.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await closePubSub();
    await closeDatabase();
  });

  it('delivers ordered live balls simultaneously to multiple clients', async () => {
    const c1 = await connectWs(`ws://127.0.0.1:${port}/ws?matchId=demo`);
    const c2 = await connectWs(`ws://127.0.0.1:${port}/ws?matchId=demo`);

    await waitFor(() => c1.messages.some((m) => m.type === 'connected') && c2.messages.some((m) => m.type === 'connected'));

    const b1 = await generateNextBall('demo', { force: true });
    const b2 = await generateNextBall('demo', { force: true });
    expect(b1).not.toBeNull();
    expect(b2).not.toBeNull();

    await waitFor(() => {
      const s1 = c1.messages.filter((m) => m.type === 'ball').map((m) => Number(m.seq));
      const s2 = c2.messages.filter((m) => m.type === 'ball').map((m) => Number(m.seq));
      return s1.includes(b2!.seq) && s2.includes(b2!.seq);
    });

    const seqs1 = c1.messages.filter((m) => m.type === 'ball').map((m) => Number(m.seq));
    expect(seqs1).toEqual([b1!.seq, b2!.seq]);

    c1.ws.close();
    c2.ws.close();
  });

  it('replays missed balls on reconnect and prevents gaps/duplicates during concurrent live balls', async () => {
    // Reconnect from since=5 while simultaneously firing new live balls during replay!
    const reconnecting = await connectWs(`ws://127.0.0.1:${port}/ws?matchId=demo&since=5`);

    // Fire 3 rapid balls concurrently while the socket is performing its DB replay
    const fired = await Promise.all([
      generateNextBall('demo', { force: true }),
      generateNextBall('demo', { force: true }),
      generateNextBall('demo', { force: true }),
    ]);
    const finalSeq = fired[fired.length - 1]!.seq;

    await waitFor(() => {
      const seqs = reconnecting.messages.filter((m) => m.type === 'ball').map((m) => Number(m.seq));
      return seqs.includes(finalSeq) && reconnecting.messages.some((m) => m.type === 'catchup_complete');
    }, 6000);

    const ballSeqs = reconnecting.messages.filter((m) => m.type === 'ball').map((m) => Number(m.seq));

    // Verify strictly ascending, contiguous, zero duplicates, starting at 6 up to finalSeq
    expect(ballSeqs[0]).toBe(6);
    expect(ballSeqs[ballSeqs.length - 1]).toBe(finalSeq);
    for (let i = 1; i < ballSeqs.length; i++) {
      expect(ballSeqs[i]).toBe(ballSeqs[i - 1] + 1);
    }
    expect(new Set(ballSeqs).size).toBe(ballSeqs.length);

    reconnecting.ws.close();
  });
});
