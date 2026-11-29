import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { createGeminiClient } from './ai.js';
import { createAirClient } from './airQuality.js';
import { createApp } from './app.js';
import { createStationClient, SAMPLE_KEY } from './stations.js';
import { createMemoryPool, createStore } from './store.js';

// Local development reads .env; hosted platforms set real environment variables.
if (existsSync('.env')) process.loadEnvFile('.env');

const env = (key: string) => process.env[key]?.trim() || undefined;
const isProduction = process.env.NODE_ENV === 'production';
const port = Number(env('PORT') ?? 8080);
const appOrigin = env('APP_ORIGIN') ?? `http://localhost:${isProduction ? port : 5173}`;
const geminiKey = env('GEMINI_API_KEY');
const models = (env('GEMINI_MODELS') ?? 'gemini-3.6-flash,gemini-3.5-flash,gemini-3.5-flash-lite')
  .split(',')
  .map((m) => m.trim())
  .filter(Boolean);
const googleId = env('GOOGLE_CLIENT_ID');
const googleSecret = env('GOOGLE_CLIENT_SECRET');

async function createPool(): Promise<pg.Pool> {
  const url = env('DATABASE_URL');
  if (url) {
    return new pg.Pool({
      connectionString: url,
      max: 10,
      idleTimeoutMillis: 30_000,
      // Railway's private network (*.railway.internal) is not exposed, so it runs without TLS.
      // Elsewhere TLS is verified; DATABASE_SSL_VERIFY=false is an explicit opt-out.
      ssl:
        url.includes('.railway.internal') || url.includes('localhost')
          ? false
          : { rejectUnauthorized: env('DATABASE_SSL_VERIFY') !== 'false' },
    });
  }
  if (isProduction) throw new Error('DATABASE_URL is required in production');
  console.warn('No DATABASE_URL: using an in-memory database. Data resets on restart.');
  return createMemoryPool();
}

const store = createStore(await createPool());
await store.migrate();
// Hourly sweep keeps the sessions table small.
setInterval(
  () => void store.deleteExpiredSessions(new Date()).catch(() => undefined),
  3600_000,
).unref();

// Built layout: dist/server/server/index.js can serve dist/client for single-server runs.
const here = path.dirname(fileURLToPath(import.meta.url));
const builtClient = path.resolve(here, '../../client');
const staticDir =
  env('SERVE_CLIENT') !== 'false' && existsSync(path.join(builtClient, 'index.html'))
    ? builtClient
    : undefined;

const app = createApp({
  air: createAirClient(
    fetch,
    () => new Date(),
    createStationClient(env('DATA_GOV_IN_API_KEY') ?? SAMPLE_KEY),
  ),
  ai: geminiKey ? createGeminiClient(geminiKey, models) : null,
  store,
  auth: {
    appOrigin,
    secureCookies: isProduction,
    google:
      googleId && googleSecret ? { clientId: googleId, clientSecret: googleSecret } : undefined,
  },
  staticDir,
  proxySecret: env('PROXY_SECRET'),
});

const server = app.listen(port, () => {
  console.log(
    `Nivora API on :${port} (origin ${appOrigin}, AI ${geminiKey ? 'on' : 'off'}, Google ${googleId ? 'on' : 'off'})`,
  );
});

const shutdown = () => server.close(() => process.exit(0));
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
