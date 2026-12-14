import { beforeEach, describe, expect, it } from 'vitest';
import { useInMemoryDbForTests } from '@/lib/db';
import {
  createDocument, getDocument, listDocuments, listShares, shareDocument, unshareDocument, updateDocument, deleteDocument,
} from '@/lib/documents';
import { HttpError } from '@/lib/errors';

const status = async (p: Promise<unknown>) => {
  try { await p; return 200; } catch (e) { if (e instanceof HttpError) return e.status; throw e; }
};

describe('documents + sharing (against a real in-memory Postgres)', () => {
  beforeEach(async () => { await useInMemoryDbForTests(); });

  it('persists formatted content and title changes', async () => {
    const doc = await createDocument('u_alice', { title: '  Plan  ' });
    expect(doc.title).toBe('Plan');
    await updateDocument(doc.id, 'u_alice', { title: 'Q1 plan', content: '<h1>Goals</h1><ul><li><p><strong>Ship</strong></p></li></ul>' });
    const reopened = await getDocument(doc.id, 'u_alice');
    expect(reopened.title).toBe('Q1 plan');
    expect(reopened.content).toContain('<strong>Ship</strong>');
  });

  it('hides unshared documents and enforces viewer/editor roles', async () => {
    const doc = await createDocument('u_alice', { title: 'Secret' });

    // Not shared yet: Bob gets 404, not 403, so existence is not leaked.
    expect(await status(getDocument(doc.id, 'u_bob'))).toBe(404);
    expect((await listDocuments('u_bob')).shared).toHaveLength(0);

    await shareDocument(doc.id, 'u_alice', { email: 'BOB@ajaia.test', role: 'viewer' });
    const bobView = await listDocuments('u_bob');
    expect(bobView.shared.map((d) => d.id)).toEqual([doc.id]);
    expect(bobView.owned).toHaveLength(0);
    expect(await status(updateDocument(doc.id, 'u_bob', { content: '<p>hacked</p>' }))).toBe(403);

    await shareDocument(doc.id, 'u_alice', { email: 'bob@ajaia.test', role: 'editor' });
    await updateDocument(doc.id, 'u_bob', { content: '<p>edited by bob</p>' });
    expect((await getDocument(doc.id, 'u_alice')).content).toBe('<p>edited by bob</p>');

    // Editors cannot re-share or delete.
    expect(await status(shareDocument(doc.id, 'u_bob', { email: 'carol@ajaia.test' }))).toBe(403);
    expect(await status(deleteDocument(doc.id, 'u_bob'))).toBe(403);

    await unshareDocument(doc.id, 'u_alice', 'u_bob');
    expect(await listShares(doc.id, 'u_alice')).toHaveLength(0);
    expect(await status(getDocument(doc.id, 'u_bob'))).toBe(404);
  });

  it('validates share input', async () => {
    const doc = await createDocument('u_alice', {});
    expect(await status(shareDocument(doc.id, 'u_alice', { email: 'nobody@ajaia.test' }))).toBe(400);
    expect(await status(shareDocument(doc.id, 'u_alice', { email: 'alice@ajaia.test' }))).toBe(400);
    expect(await status(shareDocument(doc.id, 'u_alice', { email: 'bob@ajaia.test', role: 'admin' }))).toBe(400);
  });
});
