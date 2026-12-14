'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export function initials(name: string) {
  return name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
}

export default function UserBar({ user, children }: { user: { name: string; email: string }; children?: React.ReactNode }) {
  const router = useRouter();
  async function signOut() {
    await fetch('/api/session', { method: 'DELETE' });
    router.push('/login');
    router.refresh();
  }
  return (
    <header className="topbar">
      <Link href="/" className="brand"><span className="brand-mark">A</span>Ajaia Docs</Link>
      {children}
      <div className="spacer" />
      <div className="user-chip">
        <span className="avatar" title={user.email}>{initials(user.name)}</span>
        <span>{user.name}</span>
        <button className="btn" onClick={signOut}>Switch user</button>
      </div>
    </header>
  );
}
