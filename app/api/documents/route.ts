import { NextResponse } from 'next/server';
import { createDocument, listDocuments } from '@/lib/documents';
import { handle, readJson } from '@/lib/http';
import { requireUser } from '@/lib/session';

export const GET = handle(async () => {
  const user = await requireUser();
  return NextResponse.json(await listDocuments(user.id));
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const body = await readJson(req);
  return NextResponse.json(await createDocument(user.id, body), { status: 201 });
});
