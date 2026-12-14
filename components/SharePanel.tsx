'use client';
import { useState } from 'react';
import type { DocDetail, ShareEntry } from '@/lib/documents';

export default function SharePanel({ doc, initialShares }: { doc: DocDetail; initialShares: ShareEntry[] }) {
  const isOwner = doc.role === 'owner';
  const [shares, setShares] = useState(initialShares);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'editor' | 'viewer'>('editor');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  async function call(input: RequestInfo, init: RequestInit) {
    setBusy(true); setMsg(null);
    try {
      const res = await fetch(input, init);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setMsg({ kind: 'error', text: data.error ?? 'Something went wrong' }); return false; }
      setShares(data);
      return true;
    } catch {
      setMsg({ kind: 'error', text: 'Network error. Try again.' });
      return false;
    } finally { setBusy(false); }
  }

  async function share(e: React.FormEvent) {
    e.preventDefault();
    const ok = await call(`/api/documents/${doc.id}/shares`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, role }),
    });
    if (ok) { setMsg({ kind: 'ok', text: `Shared with ${email.trim()}` }); setEmail(''); }
  }

  return (
    <div className="side-card">
      <h2>Sharing</h2>
      <div className="share-row" style={{ borderTop: 0 }}>
        <span style={{ flex: 1 }}>{doc.owner_name}{isOwner ? ' (you)' : ''}</span>
        <span className="badge">Owner</span>
      </div>
      {shares.map((s) => (
        <div className="share-row" key={s.user_id}>
          <span style={{ flex: 1, minWidth: 0 }}>
            <div>{s.name}</div><div className="doc-meta">{s.email}</div>
          </span>
          <span className="badge">{s.role === 'editor' ? 'Can edit' : 'Can view'}</span>
          {isOwner && (
            <button className="link-btn" disabled={busy} aria-label={`Remove ${s.name}`}
              onClick={() => call(`/api/documents/${doc.id}/shares?userId=${encodeURIComponent(s.user_id)}`, { method: 'DELETE' })}>
              Remove
            </button>
          )}
        </div>
      ))}
      {isOwner ? (
        <form className="share-form" onSubmit={share} style={{ marginTop: 12 }}>
          <input className="input" type="email" required placeholder="name@ajaia.test" value={email}
            onChange={(e) => setEmail(e.target.value)} aria-label="Email to share with" />
          <div style={{ display: 'flex', gap: 8 }}>
            <select className="input" value={role} onChange={(e) => setRole(e.target.value as 'editor' | 'viewer')} aria-label="Access level">
              <option value="editor">Can edit</option>
              <option value="viewer">Can view</option>
            </select>
            <button className="btn btn-primary" style={{ flex: 1 }} disabled={busy || !email.trim()}>Share</button>
          </div>
          <span className="hint">Demo users: alice@, bob@, carol@ajaia.test</span>
        </form>
      ) : (
        <p className="hint" style={{ marginTop: 12 }}>Only the owner can change who has access.</p>
      )}
      {msg && <p className={msg.kind === 'error' ? 'error' : 'hint'} role="status" style={msg.kind === 'ok' ? { color: 'var(--ok)' } : undefined}>{msg.text}</p>}
    </div>
  );
}
