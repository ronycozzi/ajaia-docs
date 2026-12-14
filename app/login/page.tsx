import { redirect } from 'next/navigation';
import { getCurrentUser, listUsers } from '@/lib/session';
import LoginPicker from '@/components/LoginPicker';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  if (await getCurrentUser()) redirect('/');
  const users = await listUsers();
  return (
    <main className="login-card">
      <h1>Ajaia Docs</h1>
      <p className="hint">Demo sign-in: pick a seeded account. Sign in as a second user (or use another browser) to test sharing.</p>
      <LoginPicker users={users} />
    </main>
  );
}
