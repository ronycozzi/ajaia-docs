'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { initials } from './UserBar';

export default function LoginPicker({ users }: { users: { id: string; name: string; email: string }[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  async function signIn(userId: string) {
    setBusy(userId); setError('');
    const res = await fetch('/api/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId }) });
    if (!res.ok) { setError('Could not sign in. Try again.'); setBusy(null); return; }
    router.push('/'); router.refresh();
  }
  return (
    <div>
      {users.map((u) => (
        <button key={u.id} className="btn user-option" disabled={!!busy} onClick={() => signIn(u.id)}>
          <span className="avatar">{initials(u.name)}</span>
          <span><div className="doc-title">{u.name}</div><div className="doc-meta">{u.email}</div></span>
        </button>
      ))}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
