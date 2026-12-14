import { notFound, redirect } from 'next/navigation';
import { getDocument, listShares } from '@/lib/documents';
import { HttpError } from '@/lib/errors';
import { getCurrentUser } from '@/lib/session';
import DocEditor from '@/components/DocEditor';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return { title: 'Ajaia Docs' };
  try { return { title: `${(await getDocument((await params).id, user.id)).title} · Ajaia Docs` }; }
  catch { return { title: 'Ajaia Docs' }; }
}

export default async function DocPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const { id } = await params;
  try {
    const doc = await getDocument(id, user.id);
    const shares = await listShares(id, user.id);
    return (
      <>
        <DocEditor doc={doc} initialShares={shares} user={user} />
      </>
    );
  } catch (err) {
    if (err instanceof HttpError && err.status === 404) notFound();
    throw err;
  }
}
