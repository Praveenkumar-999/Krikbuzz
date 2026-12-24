import { EventEmitter } from 'node:events';
import { Redis } from 'ioredis';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

export interface PubSubBus {
  mode: 'redis' | 'memory';
  publish(channel: string, payload: unknown): Promise<void>;
  subscribe(channel: string, handler: (payload: unknown) => void): () => void;
  checkRateLimit(key: string, maxRequests: number, windowSeconds: number): Promise<{
    allowed: boolean;
    remaining: number;
    retryAfterSeconds: number;
  }>;
  close(): Promise<void>;
}

class MemoryPubSub implements PubSubBus {
  mode: 'memory' = 'memory';
  private emitter = new EventEmitter();
  private windows = new Map<string, number[]>();

  constructor() {
    this.emitter.setMaxListeners(5000);
  }

  async publish(channel: string, payload: unknown): Promise<void> {
    this.emitter.emit(channel, payload);
  }

  subscribe(channel: string, handler: (payload: unknown) => void): () => void {
    this.emitter.on(channel, handler);
    return () => {
      this.emitter.off(channel, handler);
    };
  }

  async checkRateLimit(key: string, maxRequests: number, windowSeconds: number) {
    const now = Date.now();
    const cutoff = now - windowSeconds * 1000;
    const prev = (this.windows.get(key) ?? []).filter((ts) => ts > cutoff);
    if (prev.length >= maxRequests) {
      const oldest = prev[0] ?? now;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowSeconds * 1000 - now) / 1000));
      this.windows.set(key, prev);
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }
    prev.push(now);
    this.windows.set(key, prev);
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - prev.length),
      retryAfterSeconds: 0,
    };
  }

  async close(): Promise<void> {
    this.emitter.removeAllListeners();
    this.windows.clear();
  }
}

class RedisPubSub implements PubSubBus {
  mode: 'redis' = 'redis';
  private pub: Redis;
  private sub: Redis;
  private emitter = new EventEmitter();
  private subscribedChannels = new Set<string>();
  private fallback = new MemoryPubSub();
  private healthy = true;

  constructor(redisUrl: string) {
    this.emitter.setMaxListeners(5000);
    this.pub = new Redis(redisUrl, { lazyConnect: true, maxRetriesPerRequest: 2 });
    this.sub = new Redis(redisUrl, { lazyConnect: true, maxRetriesPerRequest: 2 });

    this.pub.on('error', (err: Error) => {
      this.healthy = false;
      logger.warn('Redis publisher error, using local fallback', { error: err.message });
    });
    this.sub.on('error', (err: Error) => {
      this.healthy = false;
      logger.warn('Redis subscriber error, using local fallback', { error: err.message });
    });

    this.sub.on('message', (channel: string, message: string) => {
      try {
        const parsed = JSON.parse(message);
        this.emitter.emit(channel, parsed);
      } catch {
        this.emitter.emit(channel, message);
      }
    });
  }

  async init(): Promise<void> {
    await Promise.all([this.pub.connect(), this.sub.connect()]);
    this.healthy = true;
    logger.info('Connected to Redis Pub/Sub');
  }

  async publish(channel: string, payload: unknown): Promise<void> {
    if (!this.healthy) {
      return this.fallback.publish(channel, payload);
    }
    try {
      await this.pub.publish(channel, JSON.stringify(payload));
    } catch {
      await this.fallback.publish(channel, payload);
    }
  }

  subscribe(channel: string, handler: (payload: unknown) => void): () => void {
    this.emitter.on(channel, handler);
    const unsubFallback = this.fallback.subscribe(channel, handler);
    if (this.healthy && !this.subscribedChannels.has(channel)) {
      this.subscribedChannels.add(channel);
      this.sub.subscribe(channel).catch(() => {});
    }
    return () => {
      this.emitter.off(channel, handler);
      unsubFallback();
    };
  }

  async checkRateLimit(key: string, maxRequests: number, windowSeconds: number) {
    if (!this.healthy) {
      return this.fallback.checkRateLimit(key, maxRequests, windowSeconds);
    }
    try {
      const now = Date.now();
      const windowMs = windowSeconds * 1000;
      const member = `${now}-${Math.random().toString(36).slice(2, 8)}`;
      const tx = this.pub.multi();
      tx.zremrangebyscore(key, 0, now - windowMs);
      tx.zcard(key);
      tx.zadd(key, now, member);
      tx.pexpire(key, windowMs);
      const results = await tx.exec();
      const count = Number(results?.[1]?.[1] ?? 0);
      if (count >= maxRequests) {
        await this.pub.zrem(key, member);
        return { allowed: false, remaining: 0, retryAfterSeconds: windowSeconds };
      }
      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - count - 1),
        retryAfterSeconds: 0,
      };
    } catch {
      return this.fallback.checkRateLimit(key, maxRequests, windowSeconds);
    }
  }

  async close(): Promise<void> {
    await this.fallback.close();
    await Promise.allSettled([this.pub.quit(), this.sub.quit()]);
  }
}

let busInstance: PubSubBus | null = null;

export async function initPubSub(): Promise<PubSubBus> {
  if (busInstance) return busInstance;
  if (env.redisUrl) {
    const redisBus = new RedisPubSub(env.redisUrl);
    try {
      await redisBus.init();
      busInstance = redisBus;
      return busInstance;
    } catch (err) {
      logger.warn('Redis unavailable, falling back to in-memory Pub/Sub', {
        error: err instanceof Error ? err.message : String(err),
      });
      await redisBus.close().catch(() => {});
    }
  }
  busInstance = new MemoryPubSub();
  logger.info('Pub/Sub initialized in single-node memory mode');
  return busInstance;
}

export function getPubSub(): PubSubBus {
  if (!busInstance) {
    busInstance = new MemoryPubSub();
  }
  return busInstance;
}

export async function closePubSub(): Promise<void> {
  if (busInstance) {
    await busInstance.close();
    busInstance = null;
  }
}
