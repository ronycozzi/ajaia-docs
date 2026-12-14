import { NextResponse } from 'next/server';
import { listShares, shareDocument, unshareDocument } from '@/lib/documents';
import { handle, readJson } from '@/lib/http';
import { HttpError } from '@/lib/errors';
import { requireUser } from '@/lib/session';

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const user = await requireUser();
  return NextResponse.json(await listShares((await params).id, user.id));
});

export const POST = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser();
  return NextResponse.json(await shareDocument((await params).id, user.id, await readJson(req)));
});

export const DELETE = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser();
  const target = new URL(req.url).searchParams.get('userId');
  if (!target) throw new HttpError(400, 'userId is required');
  return NextResponse.json(await unshareDocument((await params).id, user.id, target));
});
