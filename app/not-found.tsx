import Link from 'next/link';
export default function NotFound() {
  return (
    <main className="lost">
      <span className="mono">404 · page not on this desk</span>
      <h1>This page went <span className="mark">missing</span>.</h1>
      <p className="hint">It may have been deleted, or it hasn&apos;t been shared with you.</p>
      <div><Link className="btn btn-ink" href="/">Back to your desk</Link></div>
    </main>
  );
}
