import { redirect } from 'next/navigation';
import { listDocuments } from '@/lib/documents';
import { getCurrentUser } from '@/lib/session';
import UserBar from '@/components/UserBar';
import Shelves from '@/components/Shelves';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const { owned, shared } = await listDocuments(user.id);
  return (
    <>
      <UserBar user={user} />
      <main className="container">
        <span className="mono">{owned.length} on your desk · {shared.length} passed to you</span>
        <h1 className="hello">Welcome back, <span className="mark">{user.name.split(' ')[0]}</span>.</h1>
        <p className="hello-sub">Start a blank page, drop in a file, or pick up where you left off.</p>

        <Shelves owned={owned} shared={shared} />
      </main>
    </>
  );
}
