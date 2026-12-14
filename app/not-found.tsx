import Link from 'next/link';
export default function NotFound() {
  return (
    <main className="login-card">
      <h1>Document not found</h1>
      <p className="hint">It may have been deleted, or it hasn't been shared with you.</p>
      <Link className="btn" href="/">Back to documents</Link>
    </main>
  );
}
