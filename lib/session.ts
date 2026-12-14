import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { getDb } from './db';
import { HttpError } from './errors';

export const SESSION_COOKIE = 'ajaia_session';
export interface User { id: string; email: string; name: string }

// SESSION_SECRET if set; otherwise derive one from the (secret) database URL so a fresh
// deployment works without extra config. Local dev falls back to a fixed dev secret.
const secret = () =>
  process.env.SESSION_SECRET ||
  (process.env.DATABASE_URL ? createHmac('sha256', 'ajaia-session').update(process.env.DATABASE_URL).digest('hex') : 'dev-only-secret-change-me');
const sign = (value: string) => createHmac('sha256', secret()).update(value).digest('base64url');

export function encodeSession(userId: string) {
  return `${userId}.${sign(userId)}`;
}

export function decodeSession(token: string | undefined): string | null {
  if (!token) return null;
  const i = token.lastIndexOf('.');
  if (i <= 0) return null;
  const userId = token.slice(0, i);
  const a = Buffer.from(token.slice(i + 1));
  const b = Buffer.from(sign(userId));
  return a.length === b.length && timingSafeEqual(a, b) ? userId : null;
}

export async function listUsers(): Promise<User[]> {
  const db = await getDb();
  return db.query<User>(`SELECT id, email, name FROM users ORDER BY name`);
}

export async function getCurrentUser(): Promise<User | null> {
  const store = await cookies();
  const userId = decodeSession(store.get(SESSION_COOKIE)?.value);
  if (!userId) return null;
  const db = await getDb();
  const [user] = await db.query<User>(`SELECT id, email, name FROM users WHERE id = $1`, [userId]);
  return user ?? null;
}

export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) throw new HttpError(401, 'Please sign in');
  return user;
}
