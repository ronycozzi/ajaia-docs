'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { DocSummary } from '@/lib/documents';
import { initials, relativeTime, userColor } from '@/lib/ui';
import { ImportCard, NewDocCard } from './DashboardActions';

function DocCard({ d, shared }: { d: DocSummary; shared?: boolean }) {
  const c = userColor(d.owner_id);
  return (
    <Link href={`/docs/${d.id}`} className="card" style={{ ['--c' as string]: shared ? c : 'var(--accent)' }}>
      {shared && <span className="stamp avatar" style={{ ['--c' as string]: c }} title={`Owned by ${d.owner_name}`}>{initials(d.owner_name)}</span>}
      <h3 className="t" style={shared ? { paddingRight: 34 } : undefined}>{d.title}</h3>
      <p className="x">{d.excerpt || 'Blank page'}</p>
      <div className="foot">
        <span className="mono" suppressHydrationWarning>{relativeTime(d.updated_at)}</span>
        {shared && <span className={`tag ${d.role === 'viewer' ? 'tag-view' : 'tag-edit'}`}>{d.role === 'viewer' ? 'can view' : 'can edit'}</span>}
        {!shared && (d.share_count ?? 0) > 0 && <span className="tag tag-view" title="Shared with teammates">↗ shared · {d.share_count}</span>}
      </div>
    </Link>
  );
}

type Sort = 'recent' | 'az';

export default function Shelves({ owned, shared }: { owned: DocSummary[]; shared: DocSummary[] }) {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>('recent');
  const apply = useMemo(() => (list: DocSummary[]) => {
    const needle = q.trim().toLowerCase();
    const filtered = needle
      ? list.filter((d) => `${d.title} ${d.excerpt ?? ''} ${d.owner_name}`.toLowerCase().includes(needle))
      : list;
    return sort === 'az' ? [...filtered].sort((a, b) => a.title.localeCompare(b.title)) : filtered;
  }, [q, sort]);
  const o = apply(owned);
  const s = apply(shared);

  return (
    <>
      <div className="filters">
        <input className="input search" type="search" placeholder="Search documents…" value={q}
          onChange={(e) => setQ(e.target.value)} aria-label="Search documents" />
        <div className="seg" role="radiogroup" aria-label="Sort">
          <button type="button" className={sort === 'recent' ? 'on' : ''} onClick={() => setSort('recent')}>Recent</button>
          <button type="button" className={sort === 'az' ? 'on' : ''} onClick={() => setSort('az')}>A–Z</button>
        </div>
      </div>

      <div className="shelf-head"><h2>Your desk</h2><span className="mono">documents you own · {o.length}</span></div>
      <div className="grid">
        {!q && <NewDocCard />}
        {!q && <ImportCard />}
        {o.map((d) => <DocCard key={d.id} d={d} />)}
        {q && o.length === 0 && <div className="empty-note">No documents match “{q}”.</div>}
      </div>

      <div className="shelf-head"><h2>Passed to you</h2><span className="mono">shared by teammates · {s.length}</span></div>
      <div className="grid">
        {s.length === 0
          ? <div className="empty-note">{q ? `No shared documents match “${q}”.` : 'Nothing here yet. When someone shares a document with you, it lands on this shelf.'}</div>
          : s.map((d) => <DocCard key={d.id} d={d} shared />)}
      </div>
    </>
  );
}
