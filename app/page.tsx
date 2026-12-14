import Link from 'next/link';
import { redirect } from 'next/navigation';
import { listDocuments, type DocSummary } from '@/lib/documents';
import { getCurrentUser } from '@/lib/session';
import { initials, relativeTime, userColor } from '@/lib/ui';
import UserBar from '@/components/UserBar';
import { NewDocCard, ImportCard } from '@/components/DashboardActions';

export const dynamic = 'force-dynamic';

function DocCard({ d, shared }: { d: DocSummary; shared?: boolean }) {
  const c = userColor(d.owner_id);
  return (
    <Link href={`/docs/${d.id}`} className="card" style={{ ['--c' as string]: shared ? c : 'var(--accent)' }}>
      {shared && (
        <span className="stamp avatar" style={{ ['--c' as string]: c }} title={`Owned by ${d.owner_name}`}>{initials(d.owner_name)}</span>
      )}
      <h3 className="t" style={shared ? { paddingRight: 34 } : undefined}>{d.title}</h3>
      <p className="x">{d.excerpt || 'Blank page'}</p>
      <div className="foot">
        <span className="mono">{relativeTime(d.updated_at)}</span>
        {shared && <span className={`tag ${d.role === 'viewer' ? 'tag-view' : 'tag-edit'}`}>{d.role === 'viewer' ? 'can view' : 'can edit'}</span>}
      </div>
    </Link>
  );
}

export default async function Home() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const { owned, shared } = await listDocuments(user.id);
  return (
    <>
      <UserBar user={user} />
      <main className="container">
        <span className="mono">{owned.length} on your desk · {shared.length} passed to you</span>
        <h1 className="hello">Welcome back, <span className="mark">{user.name.split(' ')[0]}</span>.</h1>
        <p className="hello-sub">Start a blank page, drop in a file, or pick up where you left off.</p>

        <div className="shelf-head"><h2>Your desk</h2><span className="mono">documents you own</span></div>
        <div className="grid">
          <NewDocCard />
          <ImportCard />
          {owned.map((d) => <DocCard key={d.id} d={d} />)}
        </div>

        <div className="shelf-head"><h2>Passed to you</h2><span className="mono">shared by teammates</span></div>
        <div className="grid">
          {shared.length === 0
            ? <div className="empty-note">Nothing here yet. When someone shares a document with you, it lands on this shelf.</div>
            : shared.map((d) => <DocCard key={d.id} d={d} shared />)}
        </div>
      </main>
    </>
  );
}
