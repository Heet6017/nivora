import path from 'node:path';
import compression from 'compression';
import express, { type ErrorRequestHandler, type Request } from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import helmet from 'helmet';
import { ZodError } from 'zod';
import { nationalAqi } from '../shared/aqi.js';
import { buildHealthTips, buildNotifications } from '../shared/personal.js';
import { buildPlan, type AiNarrative, type AirSnapshot } from '../shared/plan.js';
import {
  AirQuerySchema,
  ChatPostSchema,
  CheckSchema,
  SupportSchema,
  GeocodeQuerySchema,
  HouseholdSchema,
  LoginSchema,
  SignupSchema,
  toPlanProfile,
  type ChatMessage,
  type Household,
} from '../shared/schemas.js';
import type { AiClient } from './ai.js';
import { UpstreamError, type AirClient } from './airQuality.js';
import { createAuth, hashPassword, verifyPassword, type AuthConfig } from './auth.js';
import { TtlCache } from './cache.js';
import { DuplicateEmailError, type Store } from './store.js';

export interface AppDeps {
  air: AirClient;
  /** Null when no API key is configured: the app serves rule-based plans only. */
  ai: AiClient | null;
  store: Store;
  auth: AuthConfig;
  /** Built client directory to serve when running as a single server. */
  staticDir?: string;
  /** Shared secret the edge proxy sends, so its client-IP header can be trusted. */
  proxySecret?: string;
  log?: (message: string, err?: unknown) => void;
  now?: () => Date;
  /** How long the dashboard waits for the AI summary before answering without it. */
  narrativeWaitMs?: number;
}

const HISTORY_FOR_MODEL = 20;

const delay = (ms: number) =>
  new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), ms));

const narrativeKey = (userId: string, snapshot: AirSnapshot, household: Household) =>
  `${userId}:${snapshot.current.time.slice(0, 13)}:${JSON.stringify(household)}`;

/** The signed-in user; only called after requireUser has run. */
function userOf(req: Request) {
  if (!req.user) throw new Error('requireUser must run before this handler');
  return req.user;
}

export function createApp(deps: AppDeps) {
  const {
    air,
    ai,
    store,
    staticDir,
    proxySecret,
    log = console.error,
    now = () => new Date(),
  } = deps;
  const auth = createAuth(store, deps.auth, now);
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'"],
          imgSrc: ["'self'", 'data:'],
          fontSrc: ["'self'"],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          frameAncestors: ["'none'"],
          formAction: ["'self'", 'https://accounts.google.com'],
        },
      },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
  );
  app.use(compression());
  app.use(express.json({ limit: '16kb' }));

  const clientKey = (req: Request) => {
    const edgeIp = req.headers['cf-connecting-ip'];
    const trusted = proxySecret && req.headers['x-nivora-proxy'] === proxySecret;
    return ipKeyGenerator(trusted && typeof edgeIp === 'string' ? edgeIp : (req.ip ?? ''));
  };
  const limiter = (limit: number, windowMs = 60_000) =>
    rateLimit({
      windowMs,
      limit,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      keyGenerator: clientKey,
    });
  const dataLimit = limiter(60);
  const aiLimit = limiter(20);
  const authLimit = limiter(10, 15 * 60_000);

  // One Gemini call per household per hour of data keeps cost and latency down.
  const narrativeCache = new TtlCache<AiNarrative>(45 * 60_000, 2000);
  const inflight = new Map<string, Promise<AiNarrative | null>>();
  const narrativeWaitMs = deps.narrativeWaitMs ?? 1500;

  /** One AI call per household and hour of data, shared by every request that needs it. */
  function narrativeFor(key: string, run: () => Promise<AiNarrative>) {
    const cached = narrativeCache.get(key);
    if (cached) return Promise.resolve(cached);
    let job = inflight.get(key);
    if (!job) {
      job = run()
        .then((n) => {
          narrativeCache.set(key, n);
          return n;
        })
        .catch((err: unknown) => {
          // The rule-based plan stands on its own; AI text is an enhancement.
          log('AI narrative failed', err);
          return null;
        })
        .finally(() => inflight.delete(key));
      inflight.set(key, job);
    }
    return job;
  }

  app.use('/api', auth.sameOrigin, auth.loadUser);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', ai: ai !== null, google: Boolean(deps.auth.google) });
  });

  // Public data

  app.get('/api/places', dataLimit, async (req, res) => {
    const { q } = GeocodeQuerySchema.parse(req.query);
    res.set('Cache-Control', 'public, max-age=86400');
    res.json({ places: await air.searchPlaces(q) });
  });

  app.get('/api/air', dataLimit, async (req, res) => {
    const { lat, lon, name } = AirQuerySchema.parse(req.query);
    const snapshot = await air.getAir({ latitude: lat, longitude: lon, name });
    const now = nationalAqi(snapshot.current.pm25, snapshot.current.pm10);
    res.set('Cache-Control', 'public, max-age=600');
    res.json({ air: snapshot, aqi: now.aqi, category: now.category, dominant: now.dominant });
  });

  // Accounts

  app.post('/api/auth/signup', authLimit, async (req, res) => {
    const { name, email, password } = SignupSchema.parse(req.body);
    try {
      const user = await store.createUser({
        name,
        email,
        passwordHash: await hashPassword(password),
      });
      await auth.startSession(res, user);
      res.status(201).json({ user: { name: user.name, email: user.email }, hasProfile: false });
    } catch (err) {
      if (err instanceof DuplicateEmailError) {
        res
          .status(409)
          .json({ error: 'An account with this email already exists. Sign in instead.' });
        return;
      }
      throw err;
    }
  });

  app.post('/api/auth/login', authLimit, async (req, res) => {
    const { email, password } = LoginSchema.parse(req.body);
    const user = await store.findUserByEmail(email);
    // verifyPassword runs even for unknown emails so timing reveals nothing.
    if (!(await verifyPassword(password, user?.passwordHash ?? null)) || !user) {
      res.status(401).json({ error: 'That email and password do not match.' });
      return;
    }
    await auth.startSession(res, user);
    const hasProfile = (await store.getProfile(user.id)) !== null;
    res.json({ user: { name: user.name, email: user.email }, hasProfile });
  });

  app.post('/api/auth/logout', async (req, res) => {
    await auth.endSession(req, res);
    res.status(204).end();
  });

  app.get('/api/auth/me', auth.requireUser, async (req, res) => {
    const user = userOf(req);
    res.set('Cache-Control', 'no-store');
    res.json({
      user: { name: user.name, email: user.email, google: user.googleSub !== null },
      hasProfile: (await store.getProfile(user.id)) !== null,
    });
  });

  app.get('/api/auth/google', authLimit, auth.googleStart);
  app.get('/api/auth/google/callback', authLimit, (req, res) => auth.googleCallback(req, res));

  app.delete('/api/account', auth.requireUser, async (req, res) => {
    await store.deleteUser(userOf(req).id);
    await auth.endSession(req, res);
    res.status(204).end();
  });

  // Household profile

  app.get('/api/profile', auth.requireUser, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ name: userOf(req).name, household: await store.getProfile(userOf(req).id) });
  });

  app.put('/api/profile', auth.requireUser, async (req, res) => {
    const household = HouseholdSchema.parse(req.body.household);
    const name = SignupSchema.shape.name.optional().parse(req.body.name);
    await store.saveProfile(userOf(req).id, household);
    if (name) await store.updateName(userOf(req).id, name);
    res.json({ household });
  });

  // Personal dashboard: air, plan, AI summary, health tips, checks and notifications in one call.

  app.get('/api/dashboard', aiLimit, auth.requireUser, async (req, res) => {
    const user = userOf(req);
    const household = await store.getProfile(user.id);
    if (!household) {
      res.status(409).json({ error: 'Finish setting up your household first.', setup: true });
      return;
    }
    const snapshot = await air.getAir(household.location);
    const plan = buildPlan(toPlanProfile(household), snapshot);
    const day = snapshot.current.time.slice(0, 10);

    // Doherty threshold: wait briefly for the AI summary, then answer anyway. A slow model keeps
    // writing in the background and the page collects it from /api/dashboard/narrative.
    let narrative: AiNarrative | null = null;
    let narrativePending = false;
    if (ai) {
      const job = narrativeFor(narrativeKey(user.id, snapshot, household), () =>
        ai.narrate(plan, household, user.name),
      );
      const settled = await Promise.race([job.then((n) => ({ n })), delay(narrativeWaitMs)]);
      narrative = settled?.n ?? null;
      narrativePending = settled === undefined;
    }

    await Promise.all(
      buildNotifications(household, plan).map((n) => store.addNotification(user.id, { day, ...n })),
    );
    const [checks, notifications] = await Promise.all([
      store.getChecks(user.id, day),
      store.listNotifications(user.id),
    ]);

    res.set('Cache-Control', 'private, no-store');
    res.json({
      name: user.name,
      household,
      day,
      air: snapshot,
      plan,
      narrative,
      narrativePending,
      aiAvailable: ai !== null,
      healthTips: buildHealthTips(household, plan.dayCategory),
      checks,
      notifications,
    });
  });

  app.get('/api/dashboard/narrative', aiLimit, auth.requireUser, async (req, res) => {
    const user = userOf(req);
    const household = await store.getProfile(user.id);
    res.set('Cache-Control', 'private, no-store');
    if (!ai || !household) {
      res.json({ narrative: null });
      return;
    }
    const snapshot = await air.getAir(household.location);
    const plan = buildPlan(toPlanProfile(household), snapshot);
    const narrative = await narrativeFor(narrativeKey(user.id, snapshot, household), () =>
      ai.narrate(plan, household, user.name),
    );
    res.json({ narrative });
  });

  app.put('/api/plan/checks', auth.requireUser, async (req, res) => {
    const { day, actionId, done } = CheckSchema.parse(req.body);
    await store.setCheck(userOf(req).id, day, actionId, done);
    res.json({ checks: await store.getChecks(userOf(req).id, day) });
  });

  // Notifications

  app.get('/api/notifications', auth.requireUser, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ notifications: await store.listNotifications(userOf(req).id) });
  });

  app.post('/api/notifications/read', auth.requireUser, async (req, res) => {
    await store.markNotificationsRead(userOf(req).id);
    res.status(204).end();
  });

  // Help and support

  app.post('/api/support', authLimit, auth.requireUser, async (req, res) => {
    const { topic, message } = SupportSchema.parse(req.body);
    const id = await store.addSupportMessage(userOf(req).id, topic, message);
    // Logged without the message body so support text never lands in shared logs.
    console.info(`Support message #${id} (${topic}) received`);
    res.status(201).json({ id });
  });

  // Assistant

  app.get('/api/chat', auth.requireUser, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ messages: await store.listMessages(userOf(req).id), aiAvailable: ai !== null });
  });

  app.delete('/api/chat', auth.requireUser, async (req, res) => {
    await store.clearMessages(userOf(req).id);
    res.status(204).end();
  });

  app.post('/api/chat', aiLimit, auth.requireUser, async (req, res) => {
    const { text } = ChatPostSchema.parse(req.body);
    const user = userOf(req);
    if (!ai) {
      res.status(503).json({ error: 'The assistant needs a Gemini API key on the server.' });
      return;
    }
    const household = await store.getProfile(user.id);
    if (!household) {
      res.status(409).json({ error: 'Finish setting up your household first.', setup: true });
      return;
    }
    const plan = buildPlan(toPlanProfile(household), await air.getAir(household.location));
    const question: ChatMessage = { role: 'user', text };
    const history = [...(await store.listMessages(user.id, HISTORY_FOR_MODEL)), question];
    // Gemini expects the conversation to start with a user turn.
    while (history[0]?.role !== 'user') history.shift();
    await store.addMessage(user.id, question);

    res.status(200);
    res.set({ 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    let reply = '';
    try {
      for await (const chunk of ai.chat(plan, household, user.name, history)) {
        reply += chunk;
        res.write(chunk);
      }
    } catch (err) {
      log('AI chat failed', err);
      const note = '\n\n[The assistant stopped early. Please try again.]';
      reply += note;
      res.write(note);
    }
    if (reply.trim()) await store.addMessage(user.id, { role: 'model', text: reply.trim() });
    res.end();
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  if (staticDir) {
    app.use(
      '/assets',
      express.static(path.join(staticDir, 'assets'), { immutable: true, maxAge: '1y' }),
    );
    // No directory redirects: /app stays /app, and the router below serves its shell.
    app.use(
      express.static(staticDir, {
        maxAge: '1h',
        extensions: ['html'],
        redirect: false,
        // HTML must revalidate so a new deploy is never stuck behind cached pages.
        setHeaders: (res, file) => {
          if (file.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
        },
      }),
    );
    // Same routing as Cloudflare's _redirects: app screens share one empty shell, and
    // anything else unknown gets a real 404 so crawlers never index soft errors.
    app.get(/^\/app(\/.*)?$/, (_req, res) => {
      res.set('Cache-Control', 'no-cache');
      res.sendFile(path.join(staticDir, 'app', 'index.html'));
    });
    app.use((_req, res) => {
      res.status(404).set('Cache-Control', 'no-cache');
      res.sendFile(path.join(staticDir, '404.html'));
    });
  }

  const onError: ErrorRequestHandler = (err, req: Request, res, _next) => {
    if (err instanceof ZodError) {
      res.status(400).json({
        error: 'Some fields are missing or invalid.',
        fields: err.issues.map((i) => i.path.join('.')),
      });
      return;
    }
    if (err instanceof UpstreamError) {
      log(`Upstream error on ${req.path}`, err);
      res.status(502).json({ error: 'Live air data is unavailable right now. Try again shortly.' });
      return;
    }
    if (err?.type === 'entity.too.large' || err?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Request body is too large or not valid JSON.' });
      return;
    }
    log(`Unhandled error on ${req.path}`, err);
    res.status(500).json({ error: 'Something went wrong on our side.' });
  };
  app.use(onError);

  return app;
}
