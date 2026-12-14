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
      <ul className="features" aria-label="What you can do">
        <li><b>Rich editing</b><span>Headings, lists, autosave</span></li>
        <li><b>Import</b><span>.txt · .md · .docx</span></li>
        <li><b>Share</b><span>Editor or viewer access</span></li>
        <li><b>Live</b><span>Presence &amp; conflict safety</span></li>
        <li><b>History</b><span>Restore any version</span></li>
      </ul>
    </main>
  );
}
