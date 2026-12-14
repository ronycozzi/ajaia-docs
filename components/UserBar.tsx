'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { initials, userColor } from '@/lib/ui';

export default function UserBar({ user }: { user: { id: string; name: string; email: string } }) {
  const router = useRouter();
  async function signOut() {
    await fetch('/api/session', { method: 'DELETE' });
    router.push('/login');
    router.refresh();
  }
  return (
    <header className="topbar">
      <Link href="/" className="brand">ajaia<span className="brand-dot" />docs</Link>
      <div className="spacer" />
      <div className="me">
        <span className="avatar" style={{ ['--c' as string]: userColor(user.id) }} title={user.email}>{initials(user.name)}</span>
        <span>{user.name}</span>
        <button className="btn btn-ghost" onClick={signOut}>Switch desk ↺</button>
      </div>
    </header>
  );
}
