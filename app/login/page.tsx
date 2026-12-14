import { redirect } from 'next/navigation';
import { getCurrentUser, listUsers } from '@/lib/session';
import LoginPicker from '@/components/LoginPicker';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  if (await getCurrentUser()) redirect('/');
  const users = await listUsers();
  return (
    <main className="login">
      <span className="mono">ajaia docs · demo workspace</span>
      <h1>Who&apos;s <span className="mark">writing</span><br />today?</h1>
      <p>Pick a desk to sign in. To try sharing, hand a document to someone else, then switch desks (or open a private window).</p>
      <LoginPicker users={users} />
    </main>
  );
}
