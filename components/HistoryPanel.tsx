'use client';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useEffect, useState } from 'react';
import type { DocDetail, VersionEntry } from '@/lib/documents';
import { relativeTime } from '@/lib/ui';

function Preview({ html }: { html: string }) {
  // Rendered through the same editor schema (read-only), never as raw HTML.
  const editor = useEditor({ extensions: [StarterKit.configure({ link: false })], content: html, editable: false, immediatelyRender: false });
  return <div className="preview ProseMirror-wrap"><EditorContent editor={editor} /></div>;
}

const REASON: Record<string, string> = { autosave: 'Auto-saved', 'before-restore': 'Before a restore' };

export default function HistoryPanel({ docId, canRestore, onRestored }: {
  docId: string; canRestore: boolean; onRestored: (d: DocDetail) => void;
}) {
  const [versions, setVersions] = useState<VersionEntry[] | null>(null);
  const [open, setOpen] = useState<{ id: string; html: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`/api/documents/${docId}/versions`).then((r) => r.json()).then(setVersions).catch(() => setError('Could not load history'));
  }, [docId]);

  async function preview(id: string) {
    if (open?.id === id) { setOpen(null); return; }
    const v = await (await fetch(`/api/documents/${docId}/versions/${id}`)).json();
    setOpen({ id, html: v.content });
  }
  async function restore(id: string) {
    if (!window.confirm('Restore this version? The current text is saved in history first, so you can undo this.')) return;
    setBusy(true);
    const res = await fetch(`/api/documents/${docId}/versions/${id}`, { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setError(data.error ?? 'Could not restore'); return; }
    onRestored(data);
  }

  return (
    <div className="panel history">
      <span className="mono">version history</span>
      <h2>Earlier versions</h2>
      {error && <p className="msg-err">{error}</p>}
      {versions === null ? <p className="hint">Loading…</p> : versions.length === 0 ? (
        <p className="hint">No earlier versions yet. Snapshots are kept every few minutes and whenever a different person edits.</p>
      ) : versions.map((v) => (
        <div key={v.id} className={`ver${open?.id === v.id ? ' on' : ''}`}>
          <button className="ver-head" onClick={() => preview(v.id)} aria-expanded={open?.id === v.id}>
            <span><b suppressHydrationWarning>{relativeTime(v.created_at)}</b> · {v.created_by_name ?? 'Unknown'}</span>
            <span className="mono">{REASON[v.reason] ?? v.reason}</span>
            <span className="x">{v.excerpt || 'Empty'}</span>
          </button>
          {open?.id === v.id && (
            <>
              <Preview html={open.html} />
              {canRestore && <button className="btn btn-ink" disabled={busy} style={{ justifyContent: 'center', width: '100%' }} onClick={() => restore(v.id)}>Restore this version</button>}
            </>
          )}
        </div>
      ))}
    </div>
  );
}
