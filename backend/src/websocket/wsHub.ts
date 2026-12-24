import type { Server as HttpServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { getPrisma } from '../database/prisma.js';
import { logger } from '../config/logger.js';
import { getPubSub } from '../services/pubsub.js';
import type { BallBroadcastEvent } from '../modules/simulator/ballSimulator.js';

type ClientMode = 'REPLAYING' | 'LIVE';

interface TrackedClient {
  ws: WebSocket;
  matchId: string;
  mode: ClientMode;
  lastSentSeq: number;
  liveBuffer: BallBroadcastEvent[];
  isAlive: boolean;
  unsubscribe: (() => void) | null;
}

const MAX_BUFFERED_BYTES = 1024 * 1024; // 1 MB backpressure guard

class WebSocketHub {
  private wss: WebSocketServer | null = null;
  private clients = new Set<TrackedClient>();
  private heartbeatTimer: NodeJS.Timeout | null = null;
  private totalMessagesDelivered = 0;

  attach(server: HttpServer): void {
    if (this.wss) return;

    this.wss = new WebSocketServer({ server, path: '/ws' });

    this.wss.on('connection', (ws, req) => {
      this.handleConnection(ws, req.url ?? '/ws').catch((err) => {
        logger.error('WebSocket connection setup error', {
          error: err instanceof Error ? err.message : String(err),
        });
        ws.close(1011, 'Internal server error');
      });
    });

    this.heartbeatTimer = setInterval(() => {
      const countsByMatch = this.getConnectedCountsByMatch();
      for (const client of this.clients) {
        if (!client.isAlive) {
          this.cleanupClient(client);
          client.ws.terminate();
          continue;
        }
        client.isAlive = false;
        if (client.ws.readyState === WebSocket.OPEN) {
          client.ws.ping();
          this.sendJson(client, {
            type: 'heartbeat',
            matchId: client.matchId,
            lastSeq: client.lastSentSeq,
            connectedFans: countsByMatch[client.matchId] ?? 1,
            ts: new Date().toISOString(),
          });
        }
      }
    }, 15000);

    logger.info('WebSocket hub attached at /ws');
  }

  private sendJson(client: TrackedClient, payload: unknown): boolean {
    if (client.ws.readyState !== WebSocket.OPEN) return false;
    if (client.ws.bufferedAmount > MAX_BUFFERED_BYTES) {
      logger.warn('Dropping outbound frame due to socket backpressure', {
        matchId: client.matchId,
        bufferedAmount: client.ws.bufferedAmount,
      });
      return false;
    }
    client.ws.send(JSON.stringify(payload));
    this.totalMessagesDelivered += 1;
    return true;
  }

  private toBallEvent(ball: {
    matchId: string;
    seq: number;
    cycleNumber: number;
    innings: number;
    over: number;
    ball: number;
    isLegal: boolean;
    batsman: string;
    nonStriker: string;
    bowler: string;
    runs: number;
    extras: number;
    totalRuns: number;
    extraType: string | null;
    wicket: boolean;
    dismissalType: string | null;
    dismissedPlayer: string | null;
    commentary: string;
    shotRegion: string | null;
    timestamp: Date;
  }): BallBroadcastEvent {
    return {
      type: 'ball',
      matchId: ball.matchId,
      seq: ball.seq,
      cycleNumber: ball.cycleNumber,
      innings: ball.innings,
      over: ball.over,
      ball: ball.ball,
      isLegal: ball.isLegal,
      batsman: ball.batsman,
      nonStriker: ball.nonStriker,
      bowler: ball.bowler,
      runs: ball.runs,
      extras: ball.extras,
      totalRuns: ball.totalRuns,
      extraType: ball.extraType,
      wicket: ball.wicket,
      dismissalType: ball.dismissalType,
      dismissedPlayer: ball.dismissedPlayer,
      commentary: ball.commentary,
      shotRegion: ball.shotRegion,
      timestamp: ball.timestamp.toISOString(),
    };
  }

  private async handleConnection(ws: WebSocket, rawUrl: string): Promise<void> {
    const parsed = new URL(rawUrl, 'http://localhost');
    const matchId = parsed.searchParams.get('matchId') || 'demo';
    const sinceParam = parsed.searchParams.get('since');
    const since = sinceParam !== null ? Math.max(0, Number.parseInt(sinceParam, 10) || 0) : null;

    const prisma = getPrisma();
    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match) {
      ws.send(JSON.stringify({ type: 'error', error: 'Match not found' }));
      ws.close(1008, 'Match not found');
      return;
    }

    // If client cached a cursor ahead of current match sequence (e.g. after DB reseed/reset),
    // clamp cleanly to match.lastSeq so live deliveries are never dropped.
    const effectiveSince = since !== null ? Math.min(since, match.lastSeq) : null;
    const startSeq = effectiveSince !== null ? effectiveSince : match.lastSeq;
    const client: TrackedClient = {
      ws,
      matchId,
      mode: 'REPLAYING',
      lastSentSeq: startSeq,
      liveBuffer: [],
      isAlive: true,
      unsubscribe: null,
    };

    this.clients.add(client);

    ws.on('pong', () => {
      client.isAlive = true;
    });

    ws.on('close', () => {
      this.cleanupClient(client);
    });

    ws.on('error', () => {
      this.cleanupClient(client);
    });

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as { type?: string };
        if (msg.type === 'ping') {
          client.isAlive = true;
          this.sendJson(client, { type: 'pong', ts: new Date().toISOString() });
        }
      } catch {
        // ignore malformed inbound messages
      }
    });

    // CRITICAL RACE CONDITION PREVENTION:
    // Subscribe to Pub/Sub BEFORE querying historical balls from PostgreSQL.
    // Any live ball published during the DB query or replay is buffered in client.liveBuffer.
    client.unsubscribe = getPubSub().subscribe(`match:${matchId}`, (rawEvent: unknown) => {
      const event = rawEvent as { type?: string; seq?: number };
      if (!event || typeof event !== 'object') return;

      if (event.type === 'ball') {
        const ballEvent = event as BallBroadcastEvent;
        if (client.mode === 'REPLAYING') {
          client.liveBuffer.push(ballEvent);
          return;
        }
        // LIVE mode: strictly monotonic deduped delivery
        if (ballEvent.seq <= client.lastSentSeq) return;
        client.lastSentSeq = ballEvent.seq;
        this.sendJson(client, ballEvent);
      } else {
        // Chat, reactions, ai_commentary, etc.
        if (client.mode === 'LIVE') {
          this.sendJson(client, event);
        }
      }
    });

    const connectedFans = this.getConnectedCountsByMatch()[matchId] ?? 1;
    this.sendJson(client, {
      type: 'connected',
      matchId,
      since: startSeq,
      currentSeq: match.lastSeq,
      connectedFans,
    });

    // Replay missed deliveries from PostgreSQL in ascending sequence order
    let replayedCount = 0;
    if (effectiveSince !== null) {
      const missed = await prisma.ball.findMany({
        where: { matchId, seq: { gt: startSeq } },
        orderBy: { seq: 'asc' },
      });

      if (missed.length > 0) {
        this.sendJson(client, {
          type: 'catchup_start',
          matchId,
          fromSeq: startSeq + 1,
          count: missed.length,
        });

        for (const b of missed) {
          if (client.ws.readyState !== WebSocket.OPEN) {
            this.cleanupClient(client);
            return;
          }
          if (b.seq <= client.lastSentSeq) continue;
          client.lastSentSeq = b.seq;
          this.sendJson(client, this.toBallEvent(b));
          replayedCount += 1;
        }
      }
    }

    // Drain liveBuffer while checking for any potential gap before flipping atomically to LIVE
    while (client.liveBuffer.length > 0) {
      const batch = client.liveBuffer.splice(0, client.liveBuffer.length).sort((a, b) => a.seq - b.seq);
      for (const bufferedBall of batch) {
        if (bufferedBall.seq <= client.lastSentSeq) continue;

        if (bufferedBall.seq > client.lastSentSeq + 1) {
          const gapBalls = await prisma.ball.findMany({
            where: {
              matchId,
              seq: { gt: client.lastSentSeq, lt: bufferedBall.seq },
            },
            orderBy: { seq: 'asc' },
          });
          for (const g of gapBalls) {
            if (g.seq <= client.lastSentSeq) continue;
            client.lastSentSeq = g.seq;
            this.sendJson(client, this.toBallEvent(g));
            replayedCount += 1;
          }
        }

        if (bufferedBall.seq > client.lastSentSeq) {
          client.lastSentSeq = bufferedBall.seq;
          this.sendJson(client, bufferedBall);
          replayedCount += 1;
        }
      }
    }

    // Atomic transition from REPLAYING to LIVE within single synchronous turn
    client.mode = 'LIVE';

    if (effectiveSince !== null) {
      this.sendJson(client, {
        type: 'catchup_complete',
        matchId,
        lastSeq: client.lastSentSeq,
        missedCount: replayedCount,
      });
    }
  }

  private cleanupClient(client: TrackedClient): void {
    if (client.unsubscribe) {
      client.unsubscribe();
      client.unsubscribe = null;
    }
    this.clients.delete(client);
  }

  getConnectedCountsByMatch(): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const c of this.clients) {
      if (c.ws.readyState === WebSocket.OPEN) {
        counts[c.matchId] = (counts[c.matchId] ?? 0) + 1;
      }
    }
    return counts;
  }

  getMetrics() {
    const byMatch = this.getConnectedCountsByMatch();
    return {
      totalConnectedClients: Array.from(this.clients).filter((c) => c.ws.readyState === WebSocket.OPEN).length,
      byMatch,
      totalMessagesDelivered: this.totalMessagesDelivered,
    };
  }

  async close(): Promise<void> {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    for (const client of this.clients) {
      this.cleanupClient(client);
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.close(1001, 'Server shutting down');
      }
    }
    if (this.wss) {
      await new Promise<void>((resolve) => {
        this.wss!.close(() => resolve());
      });
      this.wss = null;
    }
  }
}

export const wsHub = new WebSocketHub();
