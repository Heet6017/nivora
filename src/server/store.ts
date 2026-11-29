import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { HouseholdSchema, type ChatMessage, type Household } from '../shared/schemas.js';

export interface User {
  id: string;
  email: string;
  name: string;
  passwordHash: string | null;
  googleSub: string | null;
}

export interface Notification {
  id: number;
  day: string;
  kind: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export class DuplicateEmailError extends Error {}

/** Idempotent schema. Indexes cover every lookup the API makes. */
export const MIGRATION = `
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY,
  email text UNIQUE NOT NULL,
  name text NOT NULL,
  password_hash text,
  google_sub text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);
CREATE TABLE IF NOT EXISTS profiles (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS plan_checks (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day date NOT NULL,
  action_id text NOT NULL,
  PRIMARY KEY (user_id, day, action_id)
);
CREATE TABLE IF NOT EXISTS chat_messages (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS chat_user_idx ON chat_messages (user_id, id);
CREATE TABLE IF NOT EXISTS notifications (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day date NOT NULL,
  kind text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, day, kind)
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications (user_id, id);
CREATE TABLE IF NOT EXISTS support_messages (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  topic text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
`;

interface UserRow {
  id: string;
  email: string;
  name: string;
  password_hash: string | null;
  google_sub: string | null;
}

const toUser = (r: UserRow): User => ({
  id: r.id,
  email: r.email,
  name: r.name,
  passwordHash: r.password_hash,
  googleSub: r.google_sub,
});

const USER_COLUMNS = 'id, email, name, password_hash, google_sub';

/** "2026-11-29" whatever the driver returns for a date column. */
const isoDay = (v: unknown) =>
  v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10);

export type Store = ReturnType<typeof createStore>;

export function createStore(pool: Pool) {
  const one = async <T>(sql: string, params: unknown[]) =>
    ((await pool.query(sql, params)).rows[0] as T | undefined) ?? null;

  return {
    migrate: () => pool.query(MIGRATION),

    async createUser(input: {
      email: string;
      name: string;
      passwordHash?: string | null;
      googleSub?: string | null;
    }): Promise<User> {
      try {
        const row = await one<UserRow>(
          `INSERT INTO users (id, email, name, password_hash, google_sub)
           VALUES ($1, $2, $3, $4, $5) RETURNING ${USER_COLUMNS}`,
          [
            randomUUID(),
            input.email,
            input.name,
            input.passwordHash ?? null,
            input.googleSub ?? null,
          ],
        );
        return toUser(row as UserRow);
      } catch (err) {
        if ((err as { code?: string }).code === '23505' || /duplicate|unique/i.test(String(err))) {
          throw new DuplicateEmailError('Email already registered');
        }
        throw err;
      }
    },

    async findUserByEmail(email: string) {
      const row = await one<UserRow>(`SELECT ${USER_COLUMNS} FROM users WHERE email = $1`, [email]);
      return row && toUser(row);
    },

    async findUserByGoogleSub(sub: string) {
      const row = await one<UserRow>(`SELECT ${USER_COLUMNS} FROM users WHERE google_sub = $1`, [
        sub,
      ]);
      return row && toUser(row);
    },

    async linkGoogle(userId: string, sub: string) {
      await pool.query('UPDATE users SET google_sub = $2 WHERE id = $1', [userId, sub]);
    },

    async updateName(userId: string, name: string) {
      await pool.query('UPDATE users SET name = $2 WHERE id = $1', [userId, name]);
    },

    async createSession(tokenHash: string, userId: string, expiresAt: Date) {
      await pool.query(
        'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)',
        [tokenHash, userId, expiresAt.toISOString()],
      );
    },

    async findSessionUser(tokenHash: string, now: Date) {
      const row = await one<UserRow>(
        `SELECT u.id, u.email, u.name, u.password_hash, u.google_sub
         FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = $1 AND s.expires_at > $2`,
        [tokenHash, now.toISOString()],
      );
      return row && toUser(row);
    },

    async deleteSession(tokenHash: string) {
      await pool.query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash]);
    },

    async deleteExpiredSessions(now: Date) {
      await pool.query('DELETE FROM sessions WHERE expires_at <= $1', [now.toISOString()]);
    },

    async getProfile(userId: string): Promise<Household | null> {
      const row = await one<{ data: unknown }>('SELECT data FROM profiles WHERE user_id = $1', [
        userId,
      ]);
      if (!row) return null;
      // Stored JSON is re-validated so schema changes never crash a page.
      const data = typeof row.data === 'string' ? JSON.parse(row.data) : row.data;
      const parsed = HouseholdSchema.safeParse(data);
      return parsed.success ? parsed.data : null;
    },

    async saveProfile(userId: string, profile: Household) {
      await pool.query(
        `INSERT INTO profiles (user_id, data, updated_at) VALUES ($1, $2, now())
         ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,
        [userId, JSON.stringify(profile)],
      );
    },

    async getChecks(userId: string, day: string): Promise<string[]> {
      const { rows } = await pool.query(
        'SELECT action_id FROM plan_checks WHERE user_id = $1 AND day = $2',
        [userId, day],
      );
      return rows.map((r: { action_id: string }) => r.action_id);
    },

    async setCheck(userId: string, day: string, actionId: string, done: boolean) {
      if (done) {
        await pool.query(
          `INSERT INTO plan_checks (user_id, day, action_id) VALUES ($1, $2, $3)
           ON CONFLICT DO NOTHING`,
          [userId, day, actionId],
        );
      } else {
        await pool.query(
          'DELETE FROM plan_checks WHERE user_id = $1 AND day = $2 AND action_id = $3',
          [userId, day, actionId],
        );
      }
    },

    /** The most recent messages, oldest first. */
    async listMessages(userId: string, limit = 40): Promise<ChatMessage[]> {
      const { rows } = await pool.query(
        'SELECT role, body FROM chat_messages WHERE user_id = $1 ORDER BY id DESC LIMIT $2',
        [userId, limit],
      );
      return rows
        .reverse()
        .map((r: { role: 'user' | 'model'; body: string }) => ({ role: r.role, text: r.body }));
    },

    async addMessage(userId: string, message: ChatMessage) {
      await pool.query('INSERT INTO chat_messages (user_id, role, body) VALUES ($1, $2, $3)', [
        userId,
        message.role,
        message.text,
      ]);
    },

    async clearMessages(userId: string) {
      await pool.query('DELETE FROM chat_messages WHERE user_id = $1', [userId]);
    },

    /** Adds a notification once per user, day and kind. */
    async addNotification(
      userId: string,
      n: { day: string; kind: string; title: string; body: string },
    ) {
      await pool.query(
        `INSERT INTO notifications (user_id, day, kind, title, body) VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (user_id, day, kind) DO NOTHING`,
        [userId, n.day, n.kind, n.title, n.body],
      );
    },

    async listNotifications(userId: string, limit = 20): Promise<Notification[]> {
      const { rows } = await pool.query(
        `SELECT id, day, kind, title, body, read_at, created_at FROM notifications
         WHERE user_id = $1 ORDER BY id DESC LIMIT $2`,
        [userId, limit],
      );
      return rows.map(
        (r: {
          id: number | string;
          day: unknown;
          kind: string;
          title: string;
          body: string;
          read_at: unknown;
          created_at: unknown;
        }) => ({
          id: Number(r.id),
          day: isoDay(r.day),
          kind: r.kind,
          title: r.title,
          body: r.body,
          read: r.read_at !== null,
          createdAt: new Date(r.created_at as string).toISOString(),
        }),
      );
    },

    async markNotificationsRead(userId: string) {
      await pool.query(
        'UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL',
        [userId],
      );
    },

    async addSupportMessage(userId: string, topic: string, body: string) {
      const row = await one<{ id: number | string }>(
        'INSERT INTO support_messages (user_id, topic, body) VALUES ($1, $2, $3) RETURNING id',
        [userId, topic, body],
      );
      return Number(row?.id);
    },

    async deleteUser(userId: string) {
      await pool.query('DELETE FROM users WHERE id = $1', [userId]);
    },
  };
}

/** An in-memory Postgres for tests and for running locally without a database. */
export async function createMemoryPool(): Promise<Pool> {
  const { newDb } = await import('pg-mem');
  const db = newDb();
  const { Pool: MemPool } = db.adapters.createPg();
  return new MemPool() as Pool;
}
