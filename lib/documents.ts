import { randomUUID } from 'node:crypto';
import { getDb } from './db';
import { canDelete, canEdit, canManageSharing, canView, resolveRole, type Role, type ShareRole } from './access';
import { htmlToText } from './ui';
import { badRequest, forbidden, notFound } from './errors';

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
}
export interface DocDetail extends DocSummary {
  content: string;
}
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
  }>(
    `SELECT d.id, d.title, d.content, d.owner_id, u.name AS owner_name, d.updated_at,
            s.role AS share_role
       FROM documents d
       JOIN users u ON u.id = d.owner_id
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
            CASE WHEN d.owner_id = $1 THEN 'owner' ELSE s.role END AS role
       FROM documents d
       JOIN users u ON u.id = d.owner_id
       LEFT JOIN document_shares s ON s.document_id = d.id AND s.user_id = $1
      WHERE d.owner_id = $1 OR s.user_id = $1
      ORDER BY d.updated_at DESC`,
    [userId],
  );
  const docs: DocSummary[] = rows.map(({ head, ...r }) => ({ ...r, excerpt: htmlToText(head).slice(0, 180) }));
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
  };
}

export async function updateDocument(docId: string, userId: string, patch: { title?: unknown; content?: unknown }) {
  const { role } = await loadWithRole(docId, userId);
  if (!canEdit(role)) throw forbidden('You have view-only access to this document');
  if (patch.title === undefined && patch.content === undefined) throw badRequest('Nothing to update');
  const db = await getDb();
  const title = patch.title === undefined ? null : cleanTitle(patch.title);
  const content = patch.content === undefined ? null : checkContent(patch.content);
  await db.query(
    `UPDATE documents
        SET title = COALESCE($2, title), content = COALESCE($3, content), updated_at = now()
      WHERE id = $1`,
    [docId, title, content],
  );
  return getDocument(docId, userId);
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
