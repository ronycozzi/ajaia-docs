import { NextResponse } from 'next/server';
import { deleteDocument, getDocument, updateDocument } from '@/lib/documents';
import { handle, readJson } from '@/lib/http';
import { requireUser } from '@/lib/session';

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const user = await requireUser();
  return NextResponse.json(await getDocument((await params).id, user.id));
});

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser();
  const body = await readJson(req);
  return NextResponse.json(await updateDocument((await params).id, user.id, body));
});

export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const user = await requireUser();
  await deleteDocument((await params).id, user.id);
  return new NextResponse(null, { status: 204 });
});
