import fs from 'node:fs/promises';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

let prismaInstance: PrismaClient | null = null;
let pgliteInstance: PGlite | null = null;
let pgliteSocketServer: PGLiteSocketServer | null = null;

async function ensurePgliteSchema(db: PGlite): Promise<void> {
  const res = await db.query<{ exists: boolean }>(
    `SELECT EXISTS (
      SELECT FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = 'Match'
    ) AS exists;`
  );
  if (res.rows[0]?.exists) {
    await db.exec(`
      ALTER TABLE "Match" ADD COLUMN IF NOT EXISTS "source" TEXT NOT NULL DEFAULT 'seed';
      ALTER TABLE "Match" ADD COLUMN IF NOT EXISTS "externalScorecard" JSONB;
      ALTER TABLE "Match" ADD COLUMN IF NOT EXISTS "seriesId" INTEGER;
      ALTER TABLE "Ball" ADD COLUMN IF NOT EXISTS "speedKmh" DOUBLE PRECISION;
    `);
    return;
  }

  const migrationPath = path.join(
    env.rootDir,
    'prisma',
    'migrations',
    '20261224000000_init',
    'migration.sql'
  );
  const rawSql = await fs.readFile(migrationPath, 'utf8');
  const cleanSql = rawSql.replace(/^\uFEFF/, '');
  await db.exec(cleanSql);
  logger.info('Applied Prisma PostgreSQL migration SQL to embedded PGlite database');
}

export async function initDatabase(options?: {
  inMemory?: boolean;
  pglitePort?: number;
}): Promise<PrismaClient> {
  if (prismaInstance) return prismaInstance;

  let connectionUrl = env.databaseUrl;

  if (env.databaseMode === 'pglite' || options?.inMemory) {
    const dataDir = options?.inMemory ? undefined : env.pgliteDataDir;
    if (dataDir) {
      await fs.mkdir(dataDir, { recursive: true });
    }
    pgliteInstance = new PGlite(dataDir);
    await pgliteInstance.waitReady;
    await ensurePgliteSchema(pgliteInstance);

    const requestedPort = options?.pglitePort ?? (options?.inMemory ? 0 : env.pglitePort);
    pgliteSocketServer = new PGLiteSocketServer({
      db: pgliteInstance,
      host: '127.0.0.1',
      port: requestedPort,
      maxConnections: 25,
    });
    await pgliteSocketServer.start();
    const serverConn = pgliteSocketServer.getServerConn();
    // PGLiteSocketServer returns e.g. "127.0.0.1:54329"
    const hostPort = serverConn.replace(/^postgres(ql)?:\/\//, '');
    // PGlite executes queries in a single WASM instance; connection_limit=1 + pgbouncer=true
    // prevents prepared-statement portal ("") collisions across concurrent Prisma requests.
    connectionUrl = `postgresql://postgres:postgres@${hostPort}/postgres?schema=public&pgbouncer=true&connection_limit=1`;
    process.env.DATABASE_URL = connectionUrl;

    logger.info('Embedded PostgreSQL (PGlite) socket server started', {
      endpoint: hostPort,
      persistent: !options?.inMemory,
    });
  } else {
    logger.info('Connecting to external PostgreSQL instance');
  }

  prismaInstance = new PrismaClient({
    datasources: {
      db: { url: connectionUrl },
    },
    log: env.nodeEnv === 'development' ? ['warn', 'error'] : ['error'],
  });

  await prismaInstance.$connect();
  return prismaInstance;
}

export function getPrisma(): PrismaClient {
  if (!prismaInstance) {
    throw new Error('Database has not been initialized. Call initDatabase() first.');
  }
  return prismaInstance;
}

export async function closeDatabase(): Promise<void> {
  if (prismaInstance) {
    await prismaInstance.$disconnect().catch(() => {});
    prismaInstance = null;
  }
  if (pgliteSocketServer) {
    await pgliteSocketServer.stop().catch(() => {});
    pgliteSocketServer = null;
  }
  if (pgliteInstance) {
    await pgliteInstance.close().catch(() => {});
    pgliteInstance = null;
  }
}
