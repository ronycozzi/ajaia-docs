import { notFound, redirect } from 'next/navigation';
import { getDocument, listShares } from '@/lib/documents';
import { HttpError } from '@/lib/errors';
import { getCurrentUser } from '@/lib/session';
import UserBar from '@/components/UserBar';
import DocEditor from '@/components/DocEditor';

export const dynamic = 'force-dynamic';

export default async function DocPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const { id } = await params;
  try {
    const doc = await getDocument(id, user.id);
    const shares = await listShares(id, user.id);
    return (
      <>
        <UserBar user={user} />
        <DocEditor doc={doc} initialShares={shares} />
      </>
    );
  } catch (err) {
    if (err instanceof HttpError && err.status === 404) notFound();
    throw err;
  }
}
