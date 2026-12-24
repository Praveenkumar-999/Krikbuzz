import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { initDatabase, closeDatabase, getPrisma } from '../database/prisma.js';
import { initPubSub, closePubSub } from '../services/pubsub.js';
import { seedDatabase } from '../database/seed.js';
import { createApp } from '../app.js';
import { generateNextBall, resetSimulatorSeed } from '../modules/simulator/ballSimulator.js';
import { computeInningsScorecard } from '../modules/matches/cricketEngine.js';
import { REFUSAL_MESSAGE } from '../modules/ai/askMatch.service.js';

describe('KRIKBUZZ LIVE — API Contract, Auth, Simulator, Predictions, Chat & AI Tests', () => {
  const app = createApp();
  let fanToken = '';
  let adminToken = '';

  beforeAll(async () => {
    await initDatabase({ inMemory: true, pglitePort: 0 });
    await initPubSub();
    await seedDatabase();
    resetSimulatorSeed(20261224);
  });

  afterAll(async () => {
    await closePubSub();
    await closeDatabase();
  });

  it('GET /api/health returns exact { status: "ok" }', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  describe('Authentication & Role Enforcement', () => {
    it('signs up a new FAN user and ignores spoofed role field', async () => {
      const res = await request(app).post('/api/auth/signup').send({
        email: 'testfan@krikbuzz.live',
        password: 'Password123',
        name: 'Test Fan',
        role: 'ADMIN',
      });
      expect(res.status).toBe(201);
      expect(res.body.token).toBeTypeOf('string');
      expect(res.body.user.role).toBe('FAN');
      fanToken = res.body.token;
    });

    it('rejects duplicate signup and invalid login credentials', async () => {
      const dup = await request(app).post('/api/auth/signup').send({
        email: 'testfan@krikbuzz.live',
        password: 'Password123',
        name: 'Test Fan',
      });
      expect(dup.status).toBe(409);

      const badLogin = await request(app).post('/api/auth/login').send({
        email: 'testfan@krikbuzz.live',
        password: 'WrongPassword',
      });
      expect(badLogin.status).toBe(401);
    });

    it('logs in admin and enforces role restrictions on /simulate & /admin/overview', async () => {
      const adminRes = await request(app).post('/api/auth/login').send({
        email: 'admin@krikbuzz.live',
        password: 'Admin@123456',
      });
      expect(adminRes.status).toBe(200);
      expect(adminRes.body.user.role).toBe('ADMIN');
      adminToken = adminRes.body.token;

      // Unauthenticated -> 401
      const unauthSim = await request(app).post('/api/matches/demo/simulate').send({ action: 'step' });
      expect(unauthSim.status).toBe(401);

      // FAN -> 403
      const fanSim = await request(app)
        .post('/api/matches/demo/simulate')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ action: 'step' });
      expect(fanSim.status).toBe(403);

      const fanAdmin = await request(app)
        .get('/api/admin/overview')
        .set('Authorization', `Bearer ${fanToken}`);
      expect(fanAdmin.status).toBe(403);

      // ADMIN -> 200
      const okSim = await request(app)
        .post('/api/matches/demo/simulate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ action: 'step' });
      expect(okSim.status).toBe(200);
      expect(okSim.body.generatedCount).toBe(1);
    });
  });

  describe('Live Feed, Sequence Allocation & Cricket Rules', () => {
    it('returns matches and balls since seq in strictly ascending order', async () => {
      const matchesRes = await request(app).get('/api/matches');
      expect(matchesRes.status).toBe(200);
      expect(Array.isArray(matchesRes.body.matches)).toBe(true);
      expect(matchesRes.body.matches.some((m: { id: string }) => m.id === 'demo')).toBe(true);

      const ballsRes = await request(app).get('/api/matches/demo/balls?since=10');
      expect(ballsRes.status).toBe(200);
      const balls = ballsRes.body.balls as Array<{ seq: number }>;
      expect(balls.length).toBeGreaterThan(0);
      for (let i = 1; i < balls.length; i++) {
        expect(balls[i].seq).toBeGreaterThan(balls[i - 1].seq);
      }
    });

    it('calculates legal vs illegal deliveries and scorecard totals accurately', async () => {
      const prisma = getPrisma();
      const balls = await prisma.ball.findMany({
        where: { matchId: 'demo', cycleNumber: 1, innings: 1 },
        orderBy: { seq: 'asc' },
      });
      const card = computeInningsScorecard(balls, 1, 'India', 'Sri Lanka');
      const expectedRuns = balls.reduce((sum, b) => sum + b.totalRuns, 0);
      const expectedLegal = balls.filter((b) => b.isLegal).length;
      expect(card.runs).toBe(expectedRuns);
      expect(card.legalBalls).toBe(expectedLegal);

      const standingsRes = await request(app).get('/api/matches/standings');
      expect(standingsRes.status).toBe(200);
      expect(Array.isArray(standingsRes.body.standings)).toBe(true);
      expect(standingsRes.body.standings.length).toBeGreaterThan(0);
      const firstRow = standingsRes.body.standings[0];
      expect(firstRow).toHaveProperty('team');
      expect(firstRow).toHaveProperty('pts');
      expect(firstRow).toHaveProperty('nrr');
    });
  });

  describe('Predictions: Uniqueness, Lock & Scoring', () => {
    it('enforces one prediction per over, rejects started overs, handles concurrency, and scores on completion', async () => {
      const centre = await request(app).get('/api/matches/demo');
      const inn = centre.body.activeInningsState;
      const currentOver = Math.floor(inn.legalBalls / 6);
      const targetOver = currentOver + 2;

      // Reject already started over (over 0)
      const pastOver = await request(app)
        .post('/api/matches/demo/predictions')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ innings: inn.inningsNumber, over: 0, bucket: '6-10' });
      expect(pastOver.status).toBe(409);

      // Concurrent duplicate submissions: exactly 1 succeeds, rest fail with 409
      const concurrent = await Promise.all([
        request(app)
          .post('/api/matches/demo/predictions')
          .set('Authorization', `Bearer ${fanToken}`)
          .send({ innings: inn.inningsNumber, over: targetOver, bucket: '6-10' }),
        request(app)
          .post('/api/matches/demo/predictions')
          .set('Authorization', `Bearer ${fanToken}`)
          .send({ innings: inn.inningsNumber, over: targetOver, bucket: '11+' }),
      ]);
      const statuses = concurrent.map((r) => r.status).sort();
      expect(statuses).toEqual([201, 409]);

      // Advance simulation past targetOver so prediction gets scored
      let safety = 0;
      while (safety < 24) {
        safety += 1;
        await generateNextBall('demo', { force: true });
        const check = await request(app).get('/api/matches/demo');
        const nextInn = check.body.activeInningsState;
        if (Math.floor(nextInn.legalBalls / 6) > targetOver) break;
      }

      const lb = await request(app)
        .get('/api/matches/demo/leaderboard')
        .set('Authorization', `Bearer ${fanToken}`);
      expect(lb.status).toBe(200);
      expect(Array.isArray(lb.body.leaderboard)).toBe(true);
      const myPred = (lb.body.myPredictions as Array<{ over: number; status: string }>).find(
        (p) => p.over === targetOver
      );
      expect(myPred?.status).toBe('SCORED');
    });
  });

  describe('Fan Chat Moderation (HTTP 422) & Rate Limiting (HTTP 429)', () => {
    it('blocks abusive messages with HTTP 422 and never persists them', async () => {
      const abusive = await request(app)
        .post('/api/matches/demo/chat')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ text: 'You are a fucking idiot go die' });
      expect(abusive.status).toBe(422);

      const chatList = await request(app).get('/api/matches/demo/chat');
      const texts = (chatList.body.messages as Array<{ text: string }>).map((m) => m.text);
      expect(texts.some((t) => t.includes('idiot'))).toBe(false);
    });

    it('enforces 5 messages per 10 seconds rate limit with HTTP 429', async () => {
      const user2 = await request(app).post('/api/auth/signup').send({
        email: 'ratelimit@krikbuzz.live',
        password: 'Password123',
        name: 'Rate Limit Fan',
      });
      const token2 = user2.body.token as string;

      for (let i = 0; i < 5; i++) {
        const ok = await request(app)
          .post('/api/matches/demo/chat')
          .set('Authorization', `Bearer ${token2}`)
          .send({ text: `Go India! Cheer #${i}` });
        expect(ok.status).toBe(201);
      }

      const limited = await request(app)
        .post('/api/matches/demo/chat')
        .set('Authorization', `Bearer ${token2}`)
        .send({ text: 'Message 6 should be rate limited' });
      expect(limited.status).toBe(429);
    });
  });

  describe('AI Grounded Ask the Match & Refusal Guardrails', () => {
    it('returns factual DB-verified top scorer and refuses unavailable stats', async () => {
      const top = await request(app)
        .post('/api/matches/demo/ask')
        .send({ question: 'Who is the top scorer?' });
      expect(top.status).toBe(200);
      expect(top.body.grounded).toBe(true);
      expect(top.body.verifiedData.topScorer).toBeDefined();
      expect(top.body.answer).toContain(top.body.verifiedData.topScorer.name);

      const unknown = await request(app)
        .post('/api/matches/demo/ask')
        .send({ question: 'What is the weather forecast tomorrow and stadium ticket price?' });
      expect(unknown.status).toBe(200);
      expect(unknown.body.answer).toBe(REFUSAL_MESSAGE);
    });
  });

  describe('Real External Feed Sync Endpoints & RBAC', () => {
    it('exposes /api/sync/status and restricts POST /api/sync/trigger to ADMIN', async () => {
      const st = await request(app).get('/api/sync/status');
      expect(st.status).toBe(200);
      expect(st.body).toHaveProperty('activeProvider');
      expect(st.body).toHaveProperty('configuredKeys');

      const unauth = await request(app).post('/api/sync/trigger');
      expect(unauth.status).toBe(401);

      const fanDenied = await request(app)
        .post('/api/sync/trigger')
        .set('Authorization', `Bearer ${fanToken}`);
      expect(fanDenied.status).toBe(403);
    });
  });
});
