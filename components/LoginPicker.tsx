'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { initials, userColor } from '@/lib/ui';

const TILT = ['-3deg', '1.5deg', '-1deg'];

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
    <>
      <div className="desk-cards">
        {users.map((u, i) => (
          <button key={u.id} className="desk-card" disabled={!!busy} onClick={() => signIn(u.id)}
            style={{ ['--c' as string]: userColor(u.id), ['--r' as string]: TILT[i % TILT.length] }}>
            <span className="avatar avatar-lg" style={{ ['--c' as string]: userColor(u.id) }}>{initials(u.name)}</span>
            <div className="name">{u.name.split(' ')[0]}</div>
            <div className="mono">{busy === u.id ? 'Opening desk…' : u.email}</div>
          </button>
        ))}
      </div>
      {error && <p className="toast-error" role="alert">{error}</p>}
    </>
  );
}
