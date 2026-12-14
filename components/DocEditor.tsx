'use client';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { DocDetail, ShareEntry } from '@/lib/documents';
import SharePanel from './SharePanel';

type SaveState = 'saved' | 'dirty' | 'saving' | 'error';

function Toolbar({ editor }: { editor: Editor }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'), italic: e.isActive('italic'), underline: e.isActive('underline'),
      strike: e.isActive('strike'), h1: e.isActive('heading', { level: 1 }), h2: e.isActive('heading', { level: 2 }),
      h3: e.isActive('heading', { level: 3 }), bullet: e.isActive('bulletList'), ordered: e.isActive('orderedList'),
      quote: e.isActive('blockquote'), canUndo: e.can().undo(), canRedo: e.can().redo(),
    }),
  });
  const btn = (label: React.ReactNode, title: string, active: boolean, run: () => void, disabled = false) => (
    <button type="button" className={`tb-btn${active ? ' active' : ''}`} title={title} aria-label={title}
      aria-pressed={active} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={run}>{label}</button>
  );
  const c = () => editor.chain().focus();
  return (
    <div className="toolbar" role="toolbar" aria-label="Formatting">
      {btn('↶', 'Undo (Ctrl+Z)', false, () => c().undo().run(), !s.canUndo)}
      {btn('↷', 'Redo (Ctrl+Shift+Z)', false, () => c().redo().run(), !s.canRedo)}
      <span className="tb-sep" />
      {btn('P', 'Normal text', !s.h1 && !s.h2 && !s.h3, () => c().setParagraph().run())}
      {btn('H1', 'Heading 1', s.h1, () => c().toggleHeading({ level: 1 }).run())}
      {btn('H2', 'Heading 2', s.h2, () => c().toggleHeading({ level: 2 }).run())}
      {btn('H3', 'Heading 3', s.h3, () => c().toggleHeading({ level: 3 }).run())}
      <span className="tb-sep" />
      {btn(<b>B</b>, 'Bold (Ctrl+B)', s.bold, () => c().toggleBold().run())}
      {btn(<i>I</i>, 'Italic (Ctrl+I)', s.italic, () => c().toggleItalic().run())}
      {btn(<u>U</u>, 'Underline (Ctrl+U)', s.underline, () => c().toggleUnderline().run())}
      {btn(<s>S</s>, 'Strikethrough', s.strike, () => c().toggleStrike().run())}
      <span className="tb-sep" />
      {btn('• List', 'Bulleted list', s.bullet, () => c().toggleBulletList().run())}
      {btn('1. List', 'Numbered list', s.ordered, () => c().toggleOrderedList().run())}
      {btn('❝', 'Quote', s.quote, () => c().toggleBlockquote().run())}
    </div>
  );
}

const STATUS_TEXT: Record<SaveState, string> = {
  saved: 'All changes saved', dirty: 'Unsaved changes…', saving: 'Saving…', error: 'Save failed — retrying',
};

export default function DocEditor({ doc, initialShares }: { doc: DocDetail; initialShares: ShareEntry[] }) {
  const router = useRouter();
  const editable = doc.role === 'owner' || doc.role === 'editor';
  const [title, setTitle] = useState(doc.title);
  const [savedTitle, setSavedTitle] = useState(doc.title);
  const [status, setStatus] = useState<SaveState>('saved');
  const [error, setError] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<{ title?: string; content?: string }>({});

  const flush = useCallback(async () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    const patch = pending.current;
    if (patch.title === undefined && patch.content === undefined) return;
    pending.current = {};
    setStatus('saving');
    try {
      const res = await fetch(`/api/documents/${doc.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        // Client errors (403/400) won't fix themselves: surface them and stop retrying.
        if (res.status < 500) { setError(data.error ?? 'Could not save'); setStatus('error'); return; }
        throw new Error(data.error);
      }
      if (patch.title !== undefined) setSavedTitle(data.title);
      setError('');
      setStatus(pending.current.title !== undefined || pending.current.content !== undefined ? 'dirty' : 'saved');
    } catch {
      pending.current = { ...patch, ...pending.current };
      setStatus('error');
      timer.current = setTimeout(flush, 3000);
    }
  }, [doc.id]);

  const schedule = useCallback((patch: { title?: string; content?: string }) => {
    pending.current = { ...pending.current, ...patch };
    setStatus('dirty');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 800);
  }, [flush]);

  const editor = useEditor({
    extensions: [StarterKit.configure({ link: false })],
    content: doc.content || '<p></p>',
    editable,
    immediatelyRender: false,
    onUpdate: ({ editor: e }) => schedule({ content: e.getHTML() }),
  });

  // Warn before leaving with unsaved changes, and flush when navigating away inside the app.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (pending.current.title !== undefined || pending.current.content !== undefined) { e.preventDefault(); }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => { window.removeEventListener('beforeunload', onBeforeUnload); void flush(); };
  }, [flush]);

  function commitTitle() {
    const next = title.trim() || 'Untitled document';
    setTitle(next);
    if (next !== savedTitle) { schedule({ title: next }); void flush(); }
  }

  async function remove() {
    if (doc.role !== 'owner') return;
    const res = await fetch(`/api/documents/${doc.id}`, { method: 'DELETE' });
    if (res.ok) { router.push('/'); router.refresh(); } else setError('Could not delete document');
  }

  return (
    <div className="editor-shell">
      <section>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12, flexWrap: 'wrap' }}>
          <Link href="/" className="btn" aria-label="Back to documents">←</Link>
          <input className="title-input" value={title} disabled={!editable} maxLength={200} aria-label="Document title"
            onChange={(e) => setTitle(e.target.value)} onBlur={commitTitle}
            onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
          {editable && <span className={`save-status${status === 'error' ? ' error' : ''}`} aria-live="polite">{error || STATUS_TEXT[status]}</span>}
        </div>
        {!editable && <div className="readonly-banner">View only — {doc.owner_name} shared this document with you as a viewer.</div>}
        {editor && editable && <Toolbar editor={editor} />}
        <div className="page" style={!editable ? { borderTop: '1px solid var(--border)', borderRadius: 'var(--radius)' } : undefined}>
          <EditorContent editor={editor} />
        </div>
      </section>
      <aside>
        <SharePanel doc={doc} initialShares={initialShares} />
        {doc.role === 'owner' && (
          <button className="btn btn-danger" style={{ marginTop: 12, width: '100%' }}
            onClick={() => { if (window.confirm('Delete this document for everyone? This cannot be undone.')) void remove(); }}>
            Delete document
          </button>
        )}
      </aside>
    </div>
  );
}
