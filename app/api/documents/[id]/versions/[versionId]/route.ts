import { NextResponse } from 'next/server';
import { getVersion, restoreVersion } from '@/lib/documents';
import { handle } from '@/lib/http';
import { requireUser } from '@/lib/session';

type Ctx = { params: Promise<{ id: string; versionId: string }> };

export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const user = await requireUser();
  const { id, versionId } = await params;
  return NextResponse.json(await getVersion(id, user.id, versionId));
});

// POST = restore this version
export const POST = handle(async (_req: Request, { params }: Ctx) => {
  const user = await requireUser();
  const { id, versionId } = await params;
  return NextResponse.json(await restoreVersion(id, user.id, versionId));
});
