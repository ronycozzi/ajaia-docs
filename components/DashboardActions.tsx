'use client';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';

export default function DashboardActions() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function openResult(res: Response) {
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setError(data.error ?? 'Something went wrong'); setBusy(false); return; }
    router.push(`/docs/${data.id}`);
  }

  async function createDoc() {
    setBusy(true); setError('');
    await openResult(await fetch('/api/documents', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'Untitled document' }),
    }));
  }

  async function importFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true); setError('');
    const form = new FormData();
    form.append('file', file);
    await openResult(await fetch('/api/import', { method: 'POST', body: form }));
  }

  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
      {error && <span className="error" role="alert">{error}</span>}
      <input ref={fileRef} type="file" accept=".txt,.md,.docx" hidden onChange={importFile} />
      <button className="btn" disabled={busy} onClick={() => fileRef.current?.click()} title="Supported: .txt, .md, .docx (max 2 MB)">
        Import file
      </button>
      <button className="btn btn-primary" disabled={busy} onClick={createDoc}>+ New document</button>
      <span className="hint" style={{ width: '100%', textAlign: 'right' }}>Import supports .txt, .md and .docx (max 2 MB)</span>
    </div>
  );
}
