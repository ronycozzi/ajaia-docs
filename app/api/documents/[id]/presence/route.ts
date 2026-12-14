import { NextResponse } from 'next/server';
import { heartbeat, leave } from '@/lib/documents';
import { handle } from '@/lib/http';
import { requireUser } from '@/lib/session';

type Ctx = { params: Promise<{ id: string }> };

export const POST = handle(async (_req: Request, { params }: Ctx) => {
  const user = await requireUser();
  return NextResponse.json(await heartbeat((await params).id, user.id));
});

export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const user = await requireUser();
  await leave((await params).id, user.id);
  return new NextResponse(null, { status: 204 });
});
