import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import type { Store, User } from './store.js';

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
) => Promise<Buffer>;

export const SESSION_COOKIE = 'nv_session';
const OAUTH_COOKIE = 'nv_oauth';
const SESSION_DAYS = 30;
const KEY_LENGTH = 64;

/** "scrypt$<salt b64>$<hash b64>" */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, KEY_LENGTH);
  return `scrypt$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  const [scheme, salt, hash] = (stored ?? '').split('$');
  if (scheme !== 'scrypt' || !salt || !hash) {
    // Same work as a real check, so timing does not reveal whether the account exists.
    await scryptAsync(password, randomBytes(16), KEY_LENGTH);
    return false;
  }
  const expected = Buffer.from(hash, 'base64');
  const actual = await scryptAsync(password, Buffer.from(salt, 'base64'), expected.length);
  return timingSafeEqual(expected, actual);
}

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const base64url = (buf: Buffer) => buf.toString('base64url');

export interface AuthConfig {
  secureCookies: boolean;
  /** Public origin of the site, e.g. https://nivora.pages.dev */
  appOrigin: string;
  google?: { clientId: string; clientSecret: string };
}

export function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie ?? '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return undefined;
}

export function createAuth(store: Store, config: AuthConfig, now = () => new Date()) {
  const cookieBase = {
    httpOnly: true,
    secure: config.secureCookies,
    sameSite: 'lax' as const,
    path: '/',
  };

  async function startSession(res: Response, user: User) {
    const token = base64url(randomBytes(32));
    const expires = new Date(now().getTime() + SESSION_DAYS * 86_400_000);
    await store.createSession(hashToken(token), user.id, expires);
    res.cookie(SESSION_COOKIE, token, { ...cookieBase, expires });
  }

  async function endSession(req: Request, res: Response) {
    const token = readCookie(req, SESSION_COOKIE);
    if (token) await store.deleteSession(hashToken(token));
    res.clearCookie(SESSION_COOKIE, cookieBase);
  }

  /** Attaches req.user when the session cookie is valid. */
  async function loadUser(req: Request, _res: Response, next: NextFunction) {
    const token = readCookie(req, SESSION_COOKIE);
    if (token) req.user = (await store.findSessionUser(hashToken(token), now())) ?? undefined;
    next();
  }

  function requireUser(req: Request, res: Response, next: NextFunction) {
    if (!req.user) {
      res.status(401).json({ error: 'Sign in to continue.' });
      return;
    }
    next();
  }

  /**
   * Rejects cross-site writes. SameSite=Lax already blocks most CSRF; checking Origin also
   * covers older browsers and same-site subdomains.
   */
  function sameOrigin(req: Request, res: Response, next: NextFunction) {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const origin = req.headers.origin;
    const host = `${req.protocol}://${req.headers.host}`;
    if (origin && origin !== config.appOrigin && origin !== host) {
      res.status(403).json({ error: 'Request blocked: unexpected origin.' });
      return;
    }
    next();
  }

  // Google sign-in: OAuth 2.0 authorisation code flow with PKCE.
  const GoogleToken = z.object({ access_token: z.string() });
  const GoogleUser = z.object({
    sub: z.string(),
    email: z.string(),
    email_verified: z.boolean(),
    name: z.string().optional(),
  });
  const redirectUri = `${config.appOrigin}/api/auth/google/callback`;

  function googleStart(_req: Request, res: Response) {
    const google = config.google;
    if (!google) {
      res.status(404).json({ error: 'Google sign-in is not configured.' });
      return;
    }
    const state = base64url(randomBytes(24));
    const verifier = base64url(randomBytes(48));
    const challenge = base64url(createHash('sha256').update(verifier).digest());
    res.cookie(OAUTH_COOKIE, `${state}.${verifier}`, {
      ...cookieBase,
      path: '/api/auth/google',
      maxAge: 10 * 60_000,
    });
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.search = new URLSearchParams({
      client_id: google.clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
      prompt: 'select_account',
    }).toString();
    res.redirect(url.toString());
  }

  async function googleCallback(
    req: Request,
    res: Response,
    fetchImpl: typeof fetch = fetch,
  ): Promise<void> {
    const google = config.google;
    const fail = (reason: string) =>
      res.redirect(`${config.appOrigin}/login?error=${encodeURIComponent(reason)}`);
    if (!google) return fail('google-unavailable');

    const [state, verifier] = (readCookie(req, OAUTH_COOKIE) ?? '').split('.');
    res.clearCookie(OAUTH_COOKIE, { ...cookieBase, path: '/api/auth/google' });
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    if (!state || !verifier || req.query.state !== state || !code) return fail('google-state');

    const tokenRes = await fetchImpl('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: google.clientId,
        client_secret: google.clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
        code_verifier: verifier,
      }),
      signal: AbortSignal.timeout(8000),
    });
    const token = GoogleToken.safeParse(await tokenRes.json().catch(() => null));
    if (!tokenRes.ok || !token.success) return fail('google-token');

    const infoRes = await fetchImpl('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${token.data.access_token}` },
      signal: AbortSignal.timeout(8000),
    });
    const info = GoogleUser.safeParse(await infoRes.json().catch(() => null));
    if (!infoRes.ok || !info.success || !info.data.email_verified) return fail('google-email');

    const email = info.data.email.toLowerCase();
    let user = await store.findUserByGoogleSub(info.data.sub);
    if (!user) {
      const existing = await store.findUserByEmail(email);
      if (existing) {
        // Google verified the address, so linking it to the same email account is safe.
        await store.linkGoogle(existing.id, info.data.sub);
        user = existing;
      } else {
        user = await store.createUser({
          email,
          name: (info.data.name ?? email.split('@')[0] ?? 'Friend').slice(0, 60),
          googleSub: info.data.sub,
        });
      }
    }
    await startSession(res, user);
    const hasProfile = (await store.getProfile(user.id)) !== null;
    res.redirect(`${config.appOrigin}${hasProfile ? '/app' : '/onboarding'}`);
  }

  return {
    startSession,
    endSession,
    loadUser,
    requireUser,
    sameOrigin,
    googleStart,
    googleCallback,
  };
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: User;
  }
}
