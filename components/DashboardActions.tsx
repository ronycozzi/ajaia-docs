'use client';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';

function useOpenResult() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(req: () => Promise<Response>) {
    setBusy(true); setError('');
    try {
      const res = await req();
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error ?? 'Something went wrong'); setBusy(false); return; }
      router.push(`/docs/${data.id}`);
    } catch {
      setError('Network error. Try again.'); setBusy(false);
    }
  }
  return { busy, error, run };
}

export function NewDocCard() {
  const { busy, error, run } = useOpenResult();
  return (
    <button className="card card-new" disabled={busy} onClick={() => run(() => fetch('/api/documents', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'Untitled document' }),
    }))}>
      <span className="plus">+</span>
      <span className="t" style={{ margin: 0 }}>{busy ? 'Opening…' : 'Blank page'}</span>
      <span className="mono">new document</span>
      {error && <span className="toast-error">{error}</span>}
    </button>
  );
}

export function ImportCard() {
  const { busy, error, run } = useOpenResult();
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const upload = (file?: File) => {
    if (!file) return;
    const form = new FormData();
    form.append('file', file);
    void run(() => fetch('/api/import', { method: 'POST', body: form }));
  };
  return (
    <div role="button" tabIndex={0} className={`card card-new card-drop${dragging ? ' dragging' : ''}`}
      onClick={() => !busy && input.current?.click()}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') input.current?.click(); }}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => { e.preventDefault(); setDragging(false); upload(e.dataTransfer.files?.[0]); }}>
      <input ref={input} type="file" accept=".txt,.md,.docx" hidden
        onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
      <span className="plus" style={{ background: 'var(--sheet)', color: 'var(--ink)' }}>↥</span>
      <span className="t" style={{ margin: 0 }}>{busy ? 'Importing…' : dragging ? 'Drop it here' : 'Import a file'}</span>
      <span className="mono">.txt · .md · .docx — max 2 MB</span>
      {error && <span className="toast-error" role="alert">{error}</span>}
    </div>
  );
}
