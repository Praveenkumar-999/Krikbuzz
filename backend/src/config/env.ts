import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..', '..', '..');

dotenv.config({ path: path.join(rootDir, '.env') });

export const env = {
  rootDir,
  port: Number(process.env.PORT ?? 4000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:5173',
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:5173,http://localhost:4173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  jwtSecret: process.env.JWT_SECRET ?? 'krikbuzz-dev-secret-change-in-production-64chars-minimum-key',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  databaseMode: (process.env.DATABASE_MODE ?? 'pglite') as 'pglite' | 'postgres',
  databaseUrl:
    process.env.DATABASE_URL ??
    'postgresql://postgres:postgres@127.0.0.1:54329/postgres?schema=public',
  pglitePort: Number(process.env.PGLITE_PORT ?? 54329),
  pgliteDataDir: process.env.PGLITE_DATA_DIR ?? path.join(rootDir, '.pglite-data'),
  redisUrl: process.env.REDIS_URL ?? '',
  simulatorEnabled: (process.env.SIMULATOR_ENABLED ?? 'true') !== 'false',
  simulatorIntervalMs: Number(process.env.SIMULATOR_INTERVAL_MS ?? 3000),
  simulatorSeed: Number(process.env.SIMULATOR_SEED ?? 20261224),
  demoMatchEnabled:
    (process.env.NODE_ENV ?? 'development') === 'test'
      ? true
      : process.env.DEMO_MATCH_ENABLED !== undefined
        ? process.env.DEMO_MATCH_ENABLED !== 'false'
        : !(process.env.CRICBUZZ_RAPIDAPI_KEY || process.env.CRICKETDATA_API_KEY),
  aiProvider: process.env.AI_PROVIDER ?? 'auto',
  geminiApiKey: process.env.GEMINI_API_KEY ?? '',
  geminiModel: process.env.GEMINI_MODEL ?? 'gemini-2.5-flash',
  geminiLiveModel: process.env.GEMINI_LIVE_MODEL ?? 'gemini-2.5-flash-native-audio-preview',
  groqApiKey: process.env.GROQ_API_KEY ?? '',
  groqModel: process.env.GROQ_MODEL ?? 'llama-3.3-70b-versatile',
  openrouterApiKey: process.env.OPENROUTER_API_KEY ?? '',
  openrouterModel: process.env.OPENROUTER_MODEL ?? 'google/gemini-2.0-flash-001',
  liveFeedSyncEnabled: (process.env.LIVE_FEED_SYNC_ENABLED ?? 'true') !== 'false',
  liveFeedSyncIntervalMs: Number(process.env.LIVE_FEED_SYNC_INTERVAL_MS ?? 60000),
  cricbuzzRapidApiKey: process.env.CRICBUZZ_RAPIDAPI_KEY ?? '',
  cricbuzzRapidApiHost: process.env.CRICBUZZ_RAPIDAPI_HOST ?? 'cricbuzz-cricket.p.rapidapi.com',
  cricketDataApiKey: process.env.CRICKETDATA_API_KEY ?? '',
};
