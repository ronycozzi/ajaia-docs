import Link from 'next/link';
import { redirect } from 'next/navigation';
import { listDocuments, type DocSummary } from '@/lib/documents';
import { getCurrentUser } from '@/lib/session';
import UserBar from '@/components/UserBar';
import DashboardActions from '@/components/DashboardActions';

export const dynamic = 'force-dynamic';

function formatDate(value: string) {
  return new Date(value).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function DocList({ docs, empty, shared }: { docs: DocSummary[]; empty: string; shared?: boolean }) {
  if (docs.length === 0) return <div className="doc-list"><div className="empty">{empty}</div></div>;
  return (
    <div className="doc-list">
      {docs.map((d) => (
        <Link key={d.id} href={`/docs/${d.id}`} className="doc-row">
          <span className="doc-icon" />
          <span style={{ flex: 1, minWidth: 0 }}>
            <div className="doc-title">{d.title}</div>
            <div className="doc-meta">
              {shared ? `Owned by ${d.owner_name} · ` : ''}Edited {formatDate(d.updated_at)}
            </div>
          </span>
          {shared && <span className="badge badge-shared">{d.role === 'viewer' ? 'Can view' : 'Can edit'}</span>}
        </Link>
      ))}
    </div>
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
        <div className="page-head">
          <h1>Documents</h1>
          <div className="spacer" />
          <DashboardActions />
        </div>
        <h2 className="section-title">My documents ({owned.length})</h2>
        <DocList docs={owned} empty="No documents yet. Create one or import a .txt, .md or .docx file." />
        <h2 className="section-title">Shared with me ({shared.length})</h2>
        <DocList docs={shared} shared empty="Nothing has been shared with you yet." />
      </main>
    </>
  );
}
