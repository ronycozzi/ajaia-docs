import { randomUUID } from 'node:crypto';
import { getDb } from './db';
import { canDelete, canEdit, canManageSharing, canView, resolveRole, type Role, type ShareRole } from './access';
import { htmlToText } from './ui';
import { ConflictError, badRequest, forbidden, notFound } from './errors';

export const MAX_TITLE = 200;
export const MAX_CONTENT_BYTES = 1_000_000; // ~1 MB of HTML per document

export interface DocSummary {
  id: string;
  title: string;
  owner_id: string;
  owner_name: string;
  updated_at: string;
  role: Exclude<Role, null>;
  excerpt?: string;
  share_count?: number;
}
export interface DocDetail extends DocSummary {
  content: string;
  version: number;
  last_edited_by_name: string | null;
}
export interface VersionEntry {
  id: string;
  title: string;
  created_at: string;
  created_by_name: string | null;
  reason: string;
  excerpt: string;
}
export const SNAPSHOT_INTERVAL_SECONDS = 5 * 60;
export const PRESENCE_WINDOW_SECONDS = 20;
export interface ShareEntry {
  user_id: string;
  email: string;
  name: string;
  role: ShareRole;
}

function cleanTitle(title: unknown): string {
  const t = typeof title === 'string' ? title.trim() : '';
  if (t.length > MAX_TITLE) throw badRequest(`Title must be ${MAX_TITLE} characters or fewer`);
  return t || 'Untitled document';
}

function checkContent(content: unknown): string {
  if (typeof content !== 'string') throw badRequest('Content must be a string');
  if (Buffer.byteLength(content, 'utf8') > MAX_CONTENT_BYTES) throw badRequest('Document is too large (max 1 MB)');
  return content;
}

async function loadWithRole(docId: string, userId: string) {
  const db = await getDb();
  const [doc] = await db.query<{
    id: string; title: string; content: string; owner_id: string; owner_name: string; updated_at: string; share_role: ShareRole | null;
    version: number; last_edited_by: string | null; last_edited_by_name: string | null;
  }>(
    `SELECT d.id, d.title, d.content, d.owner_id, u.name AS owner_name, d.updated_at, d.version,
            d.last_edited_by, le.name AS last_edited_by_name, s.role AS share_role
       FROM documents d
       JOIN users u ON u.id = d.owner_id
       LEFT JOIN users le ON le.id = d.last_edited_by
       LEFT JOIN document_shares s ON s.document_id = d.id AND s.user_id = $2
      WHERE d.id = $1`,
    [docId, userId],
  );
  if (!doc) throw notFound();
  const role = resolveRole(doc, userId, doc.share_role ? { role: doc.share_role } : null);
  // Hide existence of documents the user cannot see.
  if (!canView(role)) throw notFound();
  return { doc, role: role! };
}

export async function listDocuments(userId: string) {
  const db = await getDb();
  const rows = await db.query<DocSummary & { head: string }>(
    `SELECT d.id, d.title, d.owner_id, u.name AS owner_name, d.updated_at, left(d.content, 1500) AS head,
            (SELECT count(*)::int FROM document_shares x WHERE x.document_id = d.id) AS share_count,
            CASE WHEN d.owner_id = $1 THEN 'owner' ELSE s.role END AS role
       FROM documents d
       JOIN users u ON u.id = d.owner_id
       LEFT JOIN document_shares s ON s.document_id = d.id AND s.user_id = $1
      WHERE d.owner_id = $1 OR s.user_id = $1
      ORDER BY d.updated_at DESC`,
    [userId],
  );
  const docs: DocSummary[] = rows.map(({ head, ...r }) => ({ ...r, share_count: Number(r.share_count ?? 0), excerpt: htmlToText(head).slice(0, 180) }));
  return {
    owned: docs.filter((r) => r.role === 'owner'),
    shared: docs.filter((r) => r.role !== 'owner'),
  };
}

export async function createDocument(userId: string, input: { title?: unknown; content?: unknown }) {
  const db = await getDb();
  const id = randomUUID();
  const title = cleanTitle(input.title);
  const content = input.content === undefined ? '' : checkContent(input.content);
  await db.query(`INSERT INTO documents (id, owner_id, title, content) VALUES ($1, $2, $3, $4)`, [id, userId, title, content]);
  return getDocument(id, userId);
}

export async function getDocument(docId: string, userId: string): Promise<DocDetail> {
  const { doc, role } = await loadWithRole(docId, userId);
  return {
    id: doc.id, title: doc.title, content: doc.content, owner_id: doc.owner_id,
    owner_name: doc.owner_name, updated_at: doc.updated_at, role,
    version: Number(doc.version), last_edited_by_name: doc.last_edited_by_name,
  };
}

/**
 * Save changes. Pass `baseVersion` (the version the client started editing from) to get
 * optimistic concurrency control: if someone else saved in between, a 409 ConflictError
 * carries the latest document instead of silently overwriting their work.
 */
export async function updateDocument(
  docId: string, userId: string, patch: { title?: unknown; content?: unknown; baseVersion?: unknown },
) {
  const { doc, role } = await loadWithRole(docId, userId);
  if (!canEdit(role)) throw forbidden('You have view-only access to this document');
  if (patch.title === undefined && patch.content === undefined) throw badRequest('Nothing to update');
  const base = patch.baseVersion === undefined || patch.baseVersion === null ? null : Number(patch.baseVersion);
  if (base !== null && !Number.isInteger(base)) throw badRequest('baseVersion must be an integer');
  const db = await getDb();
  const title = patch.title === undefined ? null : cleanTitle(patch.title);
  const content = patch.content === undefined ? null : checkContent(patch.content);

  if (content !== null && content !== doc.content) await maybeSnapshot(docId, doc, userId);

  const rows = await db.query<{ id: string }>(
    `UPDATE documents
        SET title = COALESCE($2, title), content = COALESCE($3, content),
            updated_at = now(), version = version + 1, last_edited_by = $4
      WHERE id = $1 AND ($5::int IS NULL OR version = $5)
      RETURNING id`,
    [docId, title, content, userId, base],
  );
  if (rows.length === 0) throw new ConflictError(await getDocument(docId, userId));
  return getDocument(docId, userId);
}

/** Keep a snapshot of the previous state at most every few minutes, or when the author changes. */
async function maybeSnapshot(docId: string, doc: { title: string; content: string; owner_id: string; last_edited_by: string | null }, userId: string) {
  if (!doc.content) return;
  const db = await getDb();
  const [last] = await db.query<{ age: number; created_by: string | null }>(
    `SELECT EXTRACT(EPOCH FROM (now() - created_at))::float AS age, created_by
       FROM document_versions WHERE document_id = $1 ORDER BY created_at DESC LIMIT 1`,
    [docId],
  );
  const authorChanged = (doc.last_edited_by ?? doc.owner_id) !== userId;
  if (!last || Number(last.age) > SNAPSHOT_INTERVAL_SECONDS || authorChanged) {
    await db.query(
      `INSERT INTO document_versions (id, document_id, title, content, created_by, reason)
       VALUES ($1, $2, $3, $4, $5, 'autosave')`,
      [randomUUID(), docId, doc.title, doc.content, doc.last_edited_by ?? doc.owner_id],
    );
  }
}

export async function listVersions(docId: string, userId: string): Promise<VersionEntry[]> {
  await loadWithRole(docId, userId);
  const db = await getDb();
  const rows = await db.query<VersionEntry & { head: string }>(
    `SELECT v.id, v.title, v.created_at, u.name AS created_by_name, v.reason, left(v.content, 1200) AS head
       FROM document_versions v
       JOIN documents d ON d.id = v.document_id
       LEFT JOIN users u ON u.id = COALESCE(v.created_by, d.owner_id)
      WHERE v.document_id = $1 ORDER BY v.created_at DESC LIMIT 50`,
    [docId],
  );
  return rows.map(({ head, ...r }) => ({ ...r, excerpt: htmlToText(head).slice(0, 160) }));
}

export async function getVersion(docId: string, userId: string, versionId: string) {
  await loadWithRole(docId, userId);
  const db = await getDb();
  const [v] = await db.query<{ id: string; title: string; content: string }>(
    `SELECT id, title, content FROM document_versions WHERE id = $1 AND document_id = $2`, [versionId, docId],
  );
  if (!v) throw notFound();
  return v;
}

export async function restoreVersion(docId: string, userId: string, versionId: string) {
  const { doc, role } = await loadWithRole(docId, userId);
  if (!canEdit(role)) throw forbidden('You have view-only access to this document');
  const v = await getVersion(docId, userId, versionId);
  const db = await getDb();
  // Save the current state first so a restore can itself be undone.
  await db.query(
    `INSERT INTO document_versions (id, document_id, title, content, created_by, reason)
     VALUES ($1, $2, $3, $4, $5, 'before-restore')`,
    [randomUUID(), docId, doc.title, doc.content, doc.last_edited_by ?? doc.owner_id],
  );
  await db.query(
    `UPDATE documents SET title = $2, content = $3, updated_at = now(), version = version + 1, last_edited_by = $4 WHERE id = $1`,
    [docId, v.title, v.content, userId],
  );
  return getDocument(docId, userId);
}

/** Heartbeat: mark the user as present and return who else is here + the latest version number. */
export async function heartbeat(docId: string, userId: string) {
  const { doc } = await loadWithRole(docId, userId);
  const db = await getDb();
  await db.query(
    `INSERT INTO document_presence (document_id, user_id, seen_at) VALUES ($1, $2, now())
     ON CONFLICT (document_id, user_id) DO UPDATE SET seen_at = now()`,
    [docId, userId],
  );
  const viewers = await db.query<{ user_id: string; name: string }>(
    `SELECT p.user_id, u.name FROM document_presence p JOIN users u ON u.id = p.user_id
      WHERE p.document_id = $1 AND p.user_id <> $2 AND p.seen_at > now() - ($3 || ' seconds')::interval
      ORDER BY u.name`,
    [docId, userId, String(PRESENCE_WINDOW_SECONDS)],
  );
  return { viewers, version: Number(doc.version), last_edited_by_name: doc.last_edited_by_name, updated_at: doc.updated_at };
}

export async function leave(docId: string, userId: string) {
  const db = await getDb();
  await db.query(`DELETE FROM document_presence WHERE document_id = $1 AND user_id = $2`, [docId, userId]);
}

export async function deleteDocument(docId: string, userId: string) {
  const { role } = await loadWithRole(docId, userId);
  if (!canDelete(role)) throw forbidden('Only the owner can delete this document');
  const db = await getDb();
  await db.query(`DELETE FROM documents WHERE id = $1`, [docId]);
}

export async function listShares(docId: string, userId: string): Promise<ShareEntry[]> {
  await loadWithRole(docId, userId);
  const db = await getDb();
  return db.query<ShareEntry>(
    `SELECT s.user_id, u.email, u.name, s.role
       FROM document_shares s JOIN users u ON u.id = s.user_id
      WHERE s.document_id = $1 ORDER BY u.name`,
    [docId],
  );
}

export async function shareDocument(docId: string, userId: string, input: { email?: unknown; role?: unknown }) {
  const { doc, role } = await loadWithRole(docId, userId);
  if (!canManageSharing(role)) throw forbidden('Only the owner can share this document');
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const shareRole = input.role === 'viewer' ? 'viewer' : input.role === 'editor' || input.role === undefined ? 'editor' : null;
  if (!email) throw badRequest('Enter an email address');
  if (!shareRole) throw badRequest('Role must be "editor" or "viewer"');
  const db = await getDb();
  const [target] = await db.query<{ id: string }>(`SELECT id FROM users WHERE lower(email) = $1`, [email]);
  if (!target) throw badRequest(`No user found with email ${email}`);
  if (target.id === doc.owner_id) throw badRequest('The owner already has full access');
  await db.query(
    `INSERT INTO document_shares (document_id, user_id, role) VALUES ($1, $2, $3)
     ON CONFLICT (document_id, user_id) DO UPDATE SET role = EXCLUDED.role`,
    [docId, target.id, shareRole],
  );
  return listShares(docId, userId);
}

export async function unshareDocument(docId: string, userId: string, targetUserId: string) {
  const { role } = await loadWithRole(docId, userId);
  if (!canManageSharing(role)) throw forbidden('Only the owner can change sharing');
  const db = await getDb();
  await db.query(`DELETE FROM document_shares WHERE document_id = $1 AND user_id = $2`, [docId, targetUserId]);
  return listShares(docId, userId);
}
