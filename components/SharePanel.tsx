'use client';
import { useState } from 'react';
import type { DocDetail, ShareEntry } from '@/lib/documents';
import { initials, userColor } from '@/lib/ui';

const DEMO = ['alice@ajaia.test', 'bob@ajaia.test', 'carol@ajaia.test'];

export default function SharePanel({ doc, shares, onChange }: {
  doc: DocDetail; shares: ShareEntry[]; onChange: (s: ShareEntry[]) => void;
}) {
  const isOwner = doc.role === 'owner';
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'editor' | 'viewer'>('editor');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  async function call(input: string, init: RequestInit) {
    setBusy(true); setMsg(null);
    try {
      const res = await fetch(input, init);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setMsg({ kind: 'error', text: data.error ?? 'Something went wrong' }); return false; }
      onChange(data);
      return true;
    } catch {
      setMsg({ kind: 'error', text: 'Network error. Try again.' });
      return false;
    } finally { setBusy(false); }
  }

  const share = (target: string, r: 'editor' | 'viewer') => call(`/api/documents/${doc.id}/shares`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: target, role: r }),
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const target = email.trim();
    if (await share(target, role)) { setMsg({ kind: 'ok', text: `Passed to ${target} ✓` }); setEmail(''); }
  }

  const taken = new Set(shares.map((s) => s.email));
  const suggestions = DEMO.filter((e) => !taken.has(e) && !e.startsWith(doc.owner_name.split(' ')[0].toLowerCase()));

  return (
    <div className="panel">
      <span className="mono">sharing</span>
      <h2>Who&apos;s at the table</h2>
      <div className="person">
        <span className="avatar" style={{ ['--c' as string]: userColor(doc.owner_id) }}>{initials(doc.owner_name)}</span>
        <span className="who">{doc.owner_name}{isOwner ? ' (you)' : ''}<small>owner</small></span>
        <span className="tag tag-edit" style={{ background: 'var(--ink)', color: 'var(--paper)' }}>owner</span>
      </div>
      {shares.map((s) => (
        <div className="person" key={s.user_id}>
          <span className="avatar" style={{ ['--c' as string]: userColor(s.user_id) }}>{initials(s.name)}</span>
          <span className="who">{s.name}<small>{s.email}</small></span>
          {isOwner ? (
            <>
              <select className="tag" style={{ cursor: 'pointer' }} value={s.role} disabled={busy} aria-label={`Access for ${s.name}`}
                onChange={(e) => share(s.email, e.target.value as 'editor' | 'viewer')}>
                <option value="editor">can edit</option>
                <option value="viewer">can view</option>
              </select>
              <button className="link-x" disabled={busy} aria-label={`Remove ${s.name}`} title="Remove access"
                onClick={() => call(`/api/documents/${doc.id}/shares?userId=${encodeURIComponent(s.user_id)}`, { method: 'DELETE' })}>×</button>
            </>
          ) : (
            <span className={`tag ${s.role === 'viewer' ? 'tag-view' : 'tag-edit'}`}>{s.role === 'viewer' ? 'can view' : 'can edit'}</span>
          )}
        </div>
      ))}
      {isOwner ? (
        <form onSubmit={submit} style={{ display: 'grid', gap: 10, marginTop: 16 }}>
          <input className="input" type="email" required placeholder="teammate@ajaia.test" value={email}
            onChange={(e) => setEmail(e.target.value)} aria-label="Email to share with" />
          <div className="seg" role="radiogroup" aria-label="Access level">
            <button type="button" className={role === 'editor' ? 'on' : ''} aria-pressed={role === 'editor'} onClick={() => setRole('editor')}>Can edit</button>
            <button type="button" className={role === 'viewer' ? 'on' : ''} aria-pressed={role === 'viewer'} onClick={() => setRole('viewer')}>Can view</button>
          </div>
          <button className="btn btn-ink" style={{ justifyContent: 'center' }} disabled={busy || !email.trim()}>Pass it on →</button>
          {suggestions.length > 0 && (
            <div className="chips"><span className="mono" style={{ alignSelf: 'center' }}>demo:</span>
              {suggestions.map((e) => <button type="button" key={e} className="chip" onClick={() => setEmail(e)}>{e.split('@')[0]}</button>)}
            </div>
          )}
        </form>
      ) : (
        <p className="hint" style={{ marginTop: 14 }}>Only the owner can change who has access.</p>
      )}
      {msg && <p className={msg.kind === 'error' ? 'msg-err' : 'msg-ok'} role="status">{msg.text}</p>}
    </div>
  );
}
