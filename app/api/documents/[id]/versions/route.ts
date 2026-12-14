import { NextResponse } from 'next/server';
import { listVersions } from '@/lib/documents';
import { handle } from '@/lib/http';
import { requireUser } from '@/lib/session';

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const user = await requireUser();
  return NextResponse.json(await listVersions((await params).id, user.id));
});
