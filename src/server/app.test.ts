import request from 'supertest';
import type { AiClient } from './ai';
import { UpstreamError, type AirClient } from './airQuality';
import { createApp, type AppDeps } from './app';
import { createMemoryPool, createStore } from './store';
import { DELHI, household, snapshot } from '../test/fixtures';

const ORIGIN = 'http://localhost:5173';

const air: AirClient = {
  getAir: vi.fn(async (location) => ({ ...snapshot(), location })),
  searchPlaces: vi.fn(async () => [
    { name: 'Delhi', region: 'Delhi, India', latitude: 28.65, longitude: 77.23 },
  ]),
};

function fakeAi(overrides: Partial<AiClient> = {}): AiClient {
  return {
    narrate: vi.fn(async () => ({
      summary: 'Go out at 2 PM.',
      reasons: { 'clean-window': 'Kids.' },
    })),
    async *chat() {
      yield 'Yes, ';
      yield 'after lunch.';
    },
    ...overrides,
  };
}

async function setup(overrides: Partial<AppDeps> = {}) {
  const store = createStore(await createMemoryPool());
  await store.migrate();
  const app = createApp({
    air,
    ai: null,
    store,
    auth: { appOrigin: ORIGIN, secureCookies: false },
    log: () => undefined,
    ...overrides,
  });
  return { app, store, agent: request.agent(app) };
}

const account = { name: 'Asha Rao', email: 'asha@example.com', password: 'correct horse' };

async function signedIn(overrides: Partial<AppDeps> = {}) {
  const ctx = await setup(overrides);
  await ctx.agent.post('/api/auth/signup').send(account).expect(201);
  return ctx;
}

async function withHousehold(overrides: Partial<AppDeps> = {}) {
  const ctx = await signedIn(overrides);
  await ctx.agent.put('/api/profile').send({ household: household() }).expect(200);
  return ctx;
}

describe('public API', () => {
  it('reports health and security headers', async () => {
    const { app } = await setup();
    const res = await request(app).get('/api/health');
    expect(res.body).toEqual({ status: 'ok', ai: false, google: false });
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('serves live air for a city with its national AQI', async () => {
    const { app } = await setup();
    const res = await request(app)
      .get('/api/air')
      .query({ lat: DELHI.latitude, lon: DELHI.longitude, name: 'Delhi' });
    expect(res.status).toBe(200);
    expect(res.body.category.key).toBe('very_poor');
    expect(res.body.aqi).toBeGreaterThan(300);
    expect(res.headers['cache-control']).toContain('max-age=600');
  });

  it('validates place search', async () => {
    const { app } = await setup();
    expect((await request(app).get('/api/places').query({ q: 'Delhi' })).status).toBe(200);
    expect((await request(app).get('/api/places').query({ q: 'D' })).status).toBe(400);
  });

  it('maps upstream failures to 502', async () => {
    const { app } = await setup({
      air: { ...air, getAir: async () => Promise.reject(new UpstreamError('down')) },
    });
    const res = await request(app).get('/api/air').query({ lat: 1, lon: 1, name: 'X' });
    expect(res.status).toBe(502);
  });

  it('returns JSON 404 for unknown API routes', async () => {
    const { app } = await setup();
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Not found');
  });
});

describe('accounts', () => {
  it('signs up with an httpOnly session cookie', async () => {
    const { agent } = await setup();
    const res = await agent.post('/api/auth/signup').send(account);
    expect(res.status).toBe(201);
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toContain('nv_session=');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    const me = await agent.get('/api/auth/me');
    expect(me.body).toEqual({
      user: { name: 'Asha Rao', email: 'asha@example.com', google: false },
      hasProfile: false,
    });
  });

  it('rejects duplicate emails and weak passwords', async () => {
    const { agent } = await signedIn();
    const dup = await agent
      .post('/api/auth/signup')
      .send({ ...account, email: 'ASHA@example.com' });
    expect(dup.status).toBe(409);
    const weak = await agent
      .post('/api/auth/signup')
      .send({ ...account, email: 'b@example.com', password: 'short' });
    expect(weak.status).toBe(400);
  });

  it('logs in only with the right password, with one message for both failures', async () => {
    const { app } = await signedIn();
    const wrong = await request(app)
      .post('/api/auth/login')
      .send({ email: account.email, password: 'nope' });
    const unknown = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ghost@example.com', password: 'nope' });
    expect(wrong.status).toBe(401);
    expect(unknown.body.error).toBe(wrong.body.error);
    const ok = await request(app)
      .post('/api/auth/login')
      .send({ email: account.email, password: account.password });
    expect(ok.status).toBe(200);
  });

  it('logs out and ends the session', async () => {
    const { agent } = await signedIn();
    await agent.post('/api/auth/logout').expect(204);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  it('blocks cross-site writes', async () => {
    const { agent } = await signedIn();
    const res = await agent
      .put('/api/profile')
      .set('Origin', 'https://evil.example')
      .send({ household: household() });
    expect(res.status).toBe(403);
  });

  it('protects personal routes', async () => {
    const { app } = await setup();
    for (const path of ['/api/profile', '/api/dashboard', '/api/chat', '/api/notifications']) {
      expect((await request(app).get(path)).status).toBe(401);
    }
  });

  it('deletes the account and everything with it', async () => {
    const { agent, app } = await withHousehold();
    await agent.delete('/api/account').expect(204);
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: account.email, password: account.password });
    expect(login.status).toBe(401);
  });
});

describe('household and dashboard', () => {
  it('validates and saves the household and name', async () => {
    const { agent } = await signedIn();
    const bad = await agent.put('/api/profile').send({ household: household({ adults: 0 }) });
    expect(bad.status).toBe(400);
    expect(bad.body.fields).toContain('adults');
    await agent.put('/api/profile').send({ household: household(), name: 'Asha R' }).expect(200);
    const profile = await agent.get('/api/profile');
    expect(profile.body.name).toBe('Asha R');
    expect(profile.body.household.location.name).toBe('Delhi');
    expect((await agent.get('/api/auth/me')).body.hasProfile).toBe(true);
  });

  it('asks for setup before the dashboard', async () => {
    const { agent } = await signedIn();
    const res = await agent.get('/api/dashboard');
    expect(res.status).toBe(409);
    expect(res.body.setup).toBe(true);
  });

  it('builds a personal dashboard with health tips and notifications', async () => {
    const { agent } = await withHousehold();
    const res = await agent.get('/api/dashboard');
    expect(res.status).toBe(200);
    expect(res.body.day).toBe('2026-11-29');
    expect(res.body.plan.actions.length).toBeGreaterThan(3);
    expect(res.body.healthTips.map((t: { id: string }) => t.id)).toContain('kids-lungs');
    const kinds = res.body.notifications.map((n: { kind: string }) => n.kind);
    expect(kinds).toEqual(expect.arrayContaining(['clean-window', 'poor-air']));
    expect(res.body.narrative).toBeNull();
    expect(res.headers['cache-control']).toContain('no-store');

    // Notifications are created once per day, however often the dashboard loads.
    const again = await agent.get('/api/dashboard');
    expect(again.body.notifications).toHaveLength(res.body.notifications.length);
  });

  it('adds the AI narrative and caches it', async () => {
    const ai = fakeAi();
    const { agent } = await withHousehold({ ai });
    const first = await agent.get('/api/dashboard');
    await agent.get('/api/dashboard');
    expect(first.body.narrative.summary).toBe('Go out at 2 PM.');
    expect(ai.narrate).toHaveBeenCalledTimes(1);
  });

  it('still returns the plan when the AI fails', async () => {
    const ai = fakeAi({ narrate: vi.fn(async () => Promise.reject(new Error('quota'))) });
    const { agent } = await withHousehold({ ai });
    const res = await agent.get('/api/dashboard');
    expect(res.status).toBe(200);
    expect(res.body.narrative).toBeNull();
    expect(res.body.aiAvailable).toBe(true);
  });

  it('saves plan check-offs per day', async () => {
    const { agent } = await withHousehold();
    const set = await agent
      .put('/api/plan/checks')
      .send({ day: '2026-11-29', actionId: 'clean-window', done: true });
    expect(set.body.checks).toEqual(['clean-window']);
    expect((await agent.get('/api/dashboard')).body.checks).toEqual(['clean-window']);
    const unset = await agent
      .put('/api/plan/checks')
      .send({ day: '2026-11-29', actionId: 'clean-window', done: false });
    expect(unset.body.checks).toEqual([]);
    const bad = await agent
      .put('/api/plan/checks')
      .send({ day: 'yesterday', actionId: 'x', done: true });
    expect(bad.status).toBe(400);
  });

  it('marks notifications read', async () => {
    const { agent } = await withHousehold();
    await agent.get('/api/dashboard');
    await agent.post('/api/notifications/read').expect(204);
    const res = await agent.get('/api/notifications');
    expect(res.body.notifications.every((n: { read: boolean }) => n.read)).toBe(true);
  });
});

describe('help and support', () => {
  it('stores a support message for a signed-in user', async () => {
    const { agent } = await signedIn();
    const res = await agent
      .post('/api/support')
      .send({ topic: 'bug', message: 'The plan did not load after I changed city.' });
    expect(res.status).toBe(201);
    expect(res.body.id).toBeGreaterThan(0);
  });

  it('validates topic and length, and requires sign-in', async () => {
    const { agent, app } = await signedIn();
    expect((await agent.post('/api/support').send({ topic: 'bug', message: 'short' })).status).toBe(
      400,
    );
    expect(
      (await agent.post('/api/support').send({ topic: 'spam', message: 'long enough message' }))
        .status,
    ).toBe(400);
    expect(
      (
        await request(app)
          .post('/api/support')
          .send({ topic: 'bug', message: 'long enough message' })
      ).status,
    ).toBe(401);
  });
});

describe('assistant', () => {
  it('needs an AI key and a household', async () => {
    const off = await withHousehold();
    expect((await off.agent.post('/api/chat').send({ text: 'Hi' })).status).toBe(503);
    const noHome = await signedIn({ ai: fakeAi() });
    expect((await noHome.agent.post('/api/chat').send({ text: 'Hi' })).status).toBe(409);
  });

  it('streams answers and keeps the conversation', async () => {
    const { agent } = await withHousehold({ ai: fakeAi() });
    const res = await agent.post('/api/chat').send({ text: 'Can we walk today?' });
    expect(res.headers['content-type']).toContain('text/plain');
    expect(res.text).toBe('Yes, after lunch.');
    const history = await agent.get('/api/chat');
    expect(history.body.messages).toEqual([
      { role: 'user', text: 'Can we walk today?' },
      { role: 'model', text: 'Yes, after lunch.' },
    ]);
    await agent.delete('/api/chat').expect(204);
    expect((await agent.get('/api/chat')).body.messages).toEqual([]);
  });

  it('tells the user when the stream breaks', async () => {
    const ai = fakeAi({
      // eslint-disable-next-line require-yield
      async *chat() {
        throw new Error('stream died');
      },
    });
    const { agent } = await withHousehold({ ai });
    const res = await agent.post('/api/chat').send({ text: 'Hi' });
    expect(res.text).toContain('stopped early');
  });

  it('rejects empty and oversized questions', async () => {
    const { agent } = await withHousehold({ ai: fakeAi() });
    expect((await agent.post('/api/chat').send({ text: '  ' })).status).toBe(400);
    expect((await agent.post('/api/chat').send({ text: 'x'.repeat(1001) })).status).toBe(400);
  });
});

describe('Google sign-in', () => {
  const google = { clientId: 'client-123', clientSecret: 'secret' };

  it('is off until configured', async () => {
    const { app } = await setup();
    expect((await request(app).get('/api/auth/google')).status).toBe(404);
  });

  it('redirects to Google with state and PKCE', async () => {
    const { app } = await setup({ auth: { appOrigin: ORIGIN, secureCookies: false, google } });
    const res = await request(app).get('/api/auth/google');
    expect(res.status).toBe(302);
    const url = new URL(res.headers.location ?? '');
    expect(url.host).toBe('accounts.google.com');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('redirect_uri')).toBe(`${ORIGIN}/api/auth/google/callback`);
    expect(String(res.headers['set-cookie'])).toContain('nv_oauth=');
  });

  it('creates an account from a verified Google profile', async () => {
    const { app } = await setup({ auth: { appOrigin: ORIGIN, secureCookies: false, google } });
    const agent = request.agent(app);
    const start = await agent.get('/api/auth/google');
    const state = new URL(start.headers.location ?? '').searchParams.get('state');

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        String(url).includes('token')
          ? Response.json({ access_token: 'at' })
          : Response.json({
              sub: 'g-1',
              email: 'Ravi@Example.com',
              email_verified: true,
              name: 'Ravi',
            }),
      ),
    );
    const cb = await agent.get('/api/auth/google/callback').query({ state, code: 'abc' });
    vi.unstubAllGlobals();

    expect(cb.status).toBe(302);
    expect(cb.headers.location).toBe(`${ORIGIN}/onboarding`);
    const me = await agent.get('/api/auth/me');
    expect(me.body.user).toEqual({ name: 'Ravi', email: 'ravi@example.com', google: true });
  });

  it('rejects a callback with the wrong state', async () => {
    const { app } = await setup({ auth: { appOrigin: ORIGIN, secureCookies: false, google } });
    const agent = request.agent(app);
    await agent.get('/api/auth/google');
    const cb = await agent.get('/api/auth/google/callback').query({ state: 'forged', code: 'abc' });
    expect(cb.headers.location).toBe(`${ORIGIN}/login?error=google-state`);
  });
});

describe('slow AI summary', () => {
  it('answers the dashboard without waiting, then serves the summary when ready', async () => {
    let finish: (value: { summary: string; reasons: Record<string, string> }) => void = () =>
      undefined;
    const narrate = vi.fn(
      () =>
        new Promise<{ summary: string; reasons: Record<string, string> }>((resolve) => {
          finish = resolve;
        }),
    );
    const { agent } = await withHousehold({ ai: fakeAi({ narrate }), narrativeWaitMs: 20 });

    const first = await agent.get('/api/dashboard');
    expect(first.body.narrative).toBeNull();
    expect(first.body.narrativePending).toBe(true);

    const later = agent.get('/api/dashboard/narrative');
    setTimeout(() => finish({ summary: 'Written late.', reasons: {} }), 30);
    expect((await later).body.narrative.summary).toBe('Written late.');
    // Both requests shared one model call.
    expect(narrate).toHaveBeenCalledTimes(1);
  });
});
