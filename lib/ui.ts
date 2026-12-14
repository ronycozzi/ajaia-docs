// Shared presentational helpers (safe for client and server).
const PALETTE = ['#ff6b4a', '#3b5bff', '#14a37f', '#c04dff', '#ff9f1c'];
const KNOWN: Record<string, string> = { u_alice: '#ff6b4a', u_bob: '#3b5bff', u_carol: '#14a37f' };

export function userColor(id: string) {
  if (KNOWN[id]) return KNOWN[id];
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

export function initials(name: string) {
  return name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
}

export function htmlToText(html: string) {
  return html.replace(/<\/(p|h[1-6]|li|blockquote)>/gi, ' ').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ').trim();
}

export function relativeTime(value: string | Date) {
  const diff = (Date.now() - new Date(value).getTime()) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`;
  return new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
