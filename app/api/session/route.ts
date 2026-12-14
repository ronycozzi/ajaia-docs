import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { handle, readJson } from '@/lib/http';
import { HttpError } from '@/lib/errors';
import { SESSION_COOKIE, encodeSession } from '@/lib/session';

// Mock sign-in: pick one of the seeded users. No passwords by design (see README).
export const POST = handle(async (req: Request) => {
  const { userId } = await readJson(req);
  if (typeof userId !== 'string') throw new HttpError(400, 'userId is required');
  const db = await getDb();
  const [user] = await db.query<{ id: string }>(`SELECT id FROM users WHERE id = $1`, [userId]);
  if (!user) throw new HttpError(400, 'Unknown user');
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, encodeSession(user.id), {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 7,
  });
  return res;
});

export const DELETE = handle(async () => {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE);
  return res;
});
