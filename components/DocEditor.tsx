'use client';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Placeholder } from '@tiptap/extensions';
import { initials, relativeTime, userColor } from '@/lib/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { DocDetail, ShareEntry } from '@/lib/documents';
import SharePanel from './SharePanel';
import HistoryPanel from './HistoryPanel';
import { htmlToMarkdown } from '@/lib/markdown';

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
    <button type="button" className={`tb${active ? ' on' : ''}`} title={title} aria-label={title}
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
      {btn('•', 'Bulleted list', s.bullet, () => c().toggleBulletList().run())}
      {btn('1.', 'Numbered list', s.ordered, () => c().toggleOrderedList().run())}
      {btn('❝', 'Quote', s.quote, () => c().toggleBlockquote().run())}
      {btn('—', 'Divider line', false, () => c().setHorizontalRule().run())}
      <span className="tb-sep" />
      {btn('⌫ Format', 'Clear formatting', false, () => c().unsetAllMarks().clearNodes().run())}
    </div>
  );
}

const STATUS_TEXT: Record<SaveState, string> = {
  saved: 'Saved', dirty: 'Editing…', saving: 'Saving…', error: 'Save failed — retrying',
};

export default function DocEditor({ doc, initialShares, user }: { doc: DocDetail; initialShares: ShareEntry[]; user: { id: string; name: string } }) {
  const router = useRouter();
  const editable = doc.role === 'owner' || doc.role === 'editor';
  const [title, setTitle] = useState(doc.title);
  const [savedTitle, setSavedTitle] = useState(doc.title);
  const [status, setStatus] = useState<SaveState>('saved');
  const [error, setError] = useState('');
  const [shares, setShares] = useState(initialShares);
  const [words, setWords] = useState(0);
  const countWords = (e: Editor) => setWords(e.getText().match(/\S+/g)?.length ?? 0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<{ title?: string; content?: string }>({});
  const baseVersion = useRef(doc.version);
  const saving = useRef(false);
  const [conflict, setConflictState] = useState<DocDetail | null>(null);
  const conflictRef = useRef<DocDetail | null>(null);
  const setConflict = (c: DocDetail | null) => { conflictRef.current = c; setConflictState(c); };
  const [viewers, setViewers] = useState<{ user_id: string; name: string }[]>([]);
  const [notice, setNotice] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [historyKey, setHistoryKey] = useState(0);

  const flush = useCallback(async () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    const patch = pending.current;
    if (patch.title === undefined && patch.content === undefined) return;
    pending.current = {};
    setStatus('saving'); saving.current = true;
    try {
      const body = patch.content !== undefined ? { ...patch, baseVersion: baseVersion.current } : patch;
      const res = await fetch(`/api/documents/${doc.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409) {
        // Someone else saved first: keep our text locally and let the user decide.
        pending.current = { ...patch, ...pending.current };
        setConflict(data.latest); setStatus('error'); setError('Not saved — newer version exists');
        return;
      }
      if (!res.ok) {
        // Client errors (403/400) won't fix themselves: surface them and stop retrying.
        if (res.status < 500) { setError(data.error ?? 'Could not save'); setStatus('error'); return; }
        throw new Error(data.error);
      }
      if (patch.title !== undefined) setSavedTitle(data.title);
      baseVersion.current = data.version;
      setError('');
      setStatus(pending.current.title !== undefined || pending.current.content !== undefined ? 'dirty' : 'saved');
    } catch {
      pending.current = { ...patch, ...pending.current };
      setStatus('error');
      timer.current = setTimeout(flush, 3000);
    } finally { saving.current = false; }
  }, [doc.id]);

  const schedule = useCallback((patch: { title?: string; content?: string }) => {
    pending.current = { ...pending.current, ...patch };
    if (conflictRef.current) { setStatus('error'); return; }   // hold saves until the conflict is resolved
    setStatus('dirty');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 800);
  }, [flush]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: false }),
      Placeholder.configure({ placeholder: 'Start writing…' }),
    ],
    content: doc.content || '<p></p>',
    editable,
    immediatelyRender: false,
    onCreate: ({ editor: e }) => countWords(e),
    onUpdate: ({ editor: e }) => { countWords(e); schedule({ content: e.getHTML() }); },
  });

  const editorRef = useRef(editor);
  editorRef.current = editor;
  const applyRemote = useCallback((latest: DocDetail) => {
    const ed = editorRef.current;
    if (!ed) return;
    ed.commands.setContent(latest.content || '<p></p>', { emitUpdate: false });
    countWords(ed);
    setTitle(latest.title); setSavedTitle(latest.title);
    baseVersion.current = latest.version;
  }, []);

  // Live collaboration: heartbeat every 4 s → who else is here + pick up other people's saves.
  useEffect(() => {
    let alive = true;
    const beat = async () => {
      try {
        const res = await fetch(`/api/documents/${doc.id}/presence`, { method: 'POST' });
        if (!res.ok || !alive) return;
        const p = await res.json();
        setViewers(p.viewers);
        const dirty = pending.current.title !== undefined || pending.current.content !== undefined;
        if (p.version > baseVersion.current && !saving.current && !conflictRef.current) {
          const latest: DocDetail = await (await fetch(`/api/documents/${doc.id}`)).json();
          if (!alive || latest.version <= baseVersion.current) return;
          if (dirty) setConflict(latest);
          else {
            applyRemote(latest);
            setNotice(`Updated with ${latest.last_edited_by_name ?? 'a teammate'}'s changes`);
            setTimeout(() => setNotice(''), 3500);
            setHistoryKey((k) => k + 1);
          }
        }
      } catch {}
    };
    void beat();
    const id = setInterval(beat, 4000);
    return () => {
      alive = false; clearInterval(id);
      void fetch(`/api/documents/${doc.id}/presence`, { method: 'DELETE', keepalive: true }).catch(() => {});
    };
  }, [doc.id, applyRemote]);

  function resolveConflict(choice: 'theirs' | 'mine') {
    const latest = conflictRef.current;
    if (!latest || !editor) return;
    setConflict(null); setError('');
    if (choice === 'theirs') {
      pending.current = {};
      applyRemote(latest); setStatus('saved');
    } else {
      baseVersion.current = latest.version;
      pending.current = { ...pending.current, content: editor.getHTML() };
      void flush();
    }
  }

  async function onRestored(latest: DocDetail) {
    pending.current = {};
    applyRemote(latest); setStatus('saved');
    setNotice('Version restored'); setTimeout(() => setNotice(''), 3000);
    setHistoryKey((k) => k + 1);
  }

  // Ctrl/Cmd+S saves immediately instead of opening the browser's "save page" dialog.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void flush().then(() => { setNotice('Saved'); setTimeout(() => setNotice(''), 1500); });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [flush]);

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

  const [copied, setCopied] = useState(false);
  async function copyLink() {
    try { await navigator.clipboard.writeText(window.location.href); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch {}
  }
  function download(kind: 'html' | 'md') {
    if (!editor) return;
    const html = editor.getHTML();
    const body = kind === 'html'
      ? `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title></head><body><h1>${title}</h1>${html}</body></html>`
      : `# ${title}\n\n${htmlToMarkdown(html)}`;
    const blob = new Blob([body], { type: kind === 'html' ? 'text/html' : 'text/markdown' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(title || 'document').replace(/[^\w\- ]+/g, '').trim() || 'document'}.${kind}`;
    a.click();
    URL.revokeObjectURL(a.href);
  }
  async function duplicate() {
    if (!editor) return;
    const res = await fetch('/api/documents', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: `Copy of ${title}`.slice(0, 200), content: editor.getHTML() }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) router.push(`/docs/${data.id}`); else setError(data.error ?? 'Could not duplicate');
  }

  async function remove() {
    if (doc.role !== 'owner') return;
    const res = await fetch(`/api/documents/${doc.id}`, { method: 'DELETE' });
    if (res.ok) { router.push('/'); router.refresh(); } else setError('Could not delete document');
  }

  const people = [{ user_id: doc.owner_id, name: doc.owner_name }, ...shares];

  return (
    <>
      <div className="doc-bar">
        <Link href="/" className="brand" aria-label="Back to your desk">ajaia<span className="brand-dot" />docs</Link>
        <div className="nav-btns">
          <button className="icon-btn" title="Back" aria-label="Back" onClick={() => router.back()}>←</button>
          <button className="icon-btn" title="Forward" aria-label="Forward" onClick={() => router.forward()}>→</button>
          <Link href="/" className="icon-btn" title="All documents" aria-label="All documents">⌂</Link>
        </div>
        <span className="mono" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 320 }}>/ {title || 'Untitled document'}</span>
        <div className="spacer" />
        {editable
          ? <span className={`status mono ${status}`} aria-live="polite"><i />{error || STATUS_TEXT[status]}</span>
          : <span className="readonly">👁 View only</span>}
        {viewers.length > 0 && (
          <span className="live" title={`${viewers.map((v) => v.name).join(', ')} ${viewers.length > 1 ? 'are' : 'is'} here now`}>
            <i />
            {viewers.map((v) => (
              <span key={v.user_id} className="avatar live-avatar" style={{ ['--c' as string]: userColor(v.user_id) }}>{initials(v.name)}</span>
            ))}
            <span className="mono">{viewers.length === 1 ? `${viewers[0].name.split(' ')[0]} is here` : `${viewers.length} here`}</span>
          </span>
        )}
        <span className="stack" title={people.map((p) => p.name).join(', ')}>
          {people.map((p) => (
            <span key={p.user_id} className="avatar" style={{ ['--c' as string]: userColor(p.user_id) }}>{initials(p.name)}</span>
          ))}
        </span>
        <span className="mono" style={{ borderLeft: '1px solid var(--line-2)', paddingLeft: 14 }}>you: {user.name.split(' ')[0]}</span>
      </div>
      <div className="desk">
        <section>
          {conflict && (
            <div className="banner banner-warn" role="alert">
              <span><b>{conflict.last_edited_by_name ?? 'Someone'}</b> saved changes while you were editing. Your text is still here — nothing was lost.</span>
              <span style={{ display: 'flex', gap: 8 }}>
                <button className="btn" onClick={() => resolveConflict('theirs')}>Load their version</button>
                <button className="btn btn-ink" onClick={() => resolveConflict('mine')}>Keep mine</button>
              </span>
            </div>
          )}
          {notice && <div className="banner banner-info" role="status">{notice}</div>}
          {editor && editable && <Toolbar editor={editor} />}
          <article className="sheet">
            <input className="sheet-title" value={title} disabled={!editable} maxLength={200} aria-label="Document title"
              placeholder="Untitled document"
              onChange={(e) => setTitle(e.target.value)} onBlur={commitTitle}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); editor?.commands.focus('start'); } }} />
            <div className="sheet-meta">
              <span className="avatar" style={{ ['--c' as string]: userColor(doc.owner_id) }}>{initials(doc.owner_name)}</span>
              <span className="mono">by {doc.owner_name}</span>
              <span className="mono">· {words} words · {Math.max(1, Math.round(words / 220))} min read</span>
              <span className="mono" suppressHydrationWarning>· edited {relativeTime(doc.updated_at)}</span>
              {!editable && <span className="mono">· shared with you as viewer</span>}
            </div>
            <EditorContent editor={editor} />
          </article>
        </section>
        <aside>
          {showHistory && <HistoryPanel key={historyKey} docId={doc.id} canRestore={editable} onRestored={onRestored} />}
          <SharePanel doc={doc} shares={shares} onChange={setShares} />
          <div className="panel actions">
            <span className="mono">quick actions</span>
            <button className="act" onClick={() => setShowHistory((v) => !v)}>🕘 {showHistory ? 'Hide version history' : 'Version history'}</button>
            <button className="act" onClick={copyLink}>🔗 {copied ? 'Link copied!' : 'Copy link'}</button>
            <button className="act" onClick={duplicate}>⧉ Make a copy</button>
            <button className="act" onClick={() => download('md')}>↓ Download .md</button>
            <button className="act" onClick={() => download('html')}>↓ Download .html</button>
            <button className="act" onClick={() => window.print()}>⎙ Print / Save as PDF</button>
          </div>
          {doc.role === 'owner' && (
            <button className="btn btn-danger" style={{ marginTop: 14, width: '100%', justifyContent: 'center' }}
              onClick={() => { if (window.confirm('Delete this document for everyone? This cannot be undone.')) void remove(); }}>
              Delete document
            </button>
          )}
        </aside>
      </div>
    </>
  );
}
