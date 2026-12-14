import { beforeEach, describe, expect, it } from 'vitest';
import { useInMemoryDbForTests } from '@/lib/db';
import {
  createDocument, getDocument, heartbeat, listVersions, restoreVersion, shareDocument, updateDocument,
} from '@/lib/documents';
import { ConflictError } from '@/lib/errors';

describe('collaboration safety', () => {
  beforeEach(async () => { await useInMemoryDbForTests(); });

  it('rejects a stale save with 409 instead of overwriting another editor', async () => {
    const doc = await createDocument('u_alice', { content: '<p>v1</p>' });
    await shareDocument(doc.id, 'u_alice', { email: 'bob@ajaia.test', role: 'editor' });
    const base = doc.version;
    // Bob saves first…
    await updateDocument(doc.id, 'u_bob', { content: '<p>bob</p>', baseVersion: base });
    // …then Alice saves from the old version.
    const err = await updateDocument(doc.id, 'u_alice', { content: '<p>alice</p>', baseVersion: base }).catch((e) => e);
    expect(err).toBeInstanceOf(ConflictError);
    expect((err as ConflictError).status).toBe(409);
    expect(((err as ConflictError).latest as { content: string }).content).toBe('<p>bob</p>');
    expect((await getDocument(doc.id, 'u_alice')).content).toBe('<p>bob</p>');
  });

  it('keeps version history and can restore (and undo the restore)', async () => {
    const doc = await createDocument('u_alice', { content: '<p>first draft</p>' });
    await shareDocument(doc.id, 'u_alice', { email: 'bob@ajaia.test', role: 'editor' });
    await updateDocument(doc.id, 'u_alice', { content: '<p>second</p>' });     // snapshot of "first draft"
    await updateDocument(doc.id, 'u_bob', { content: '<p>bob rewrite</p>' });  // author changed -> snapshot of "second"
    const versions = await listVersions(doc.id, 'u_alice');
    expect(versions.map((v) => v.excerpt)).toEqual(['second', 'first draft']);

    const restored = await restoreVersion(doc.id, 'u_alice', versions[1].id);
    expect(restored.content).toBe('<p>first draft</p>');
    const after = await listVersions(doc.id, 'u_alice');
    expect(after[0].reason).toBe('before-restore');
    expect(after[0].excerpt).toBe('bob rewrite');
  });

  it('viewers cannot restore versions', async () => {
    const doc = await createDocument('u_alice', { content: '<p>a</p>' });
    await updateDocument(doc.id, 'u_alice', { content: '<p>b</p>' });
    await shareDocument(doc.id, 'u_alice', { email: 'carol@ajaia.test', role: 'viewer' });
    const [v] = await listVersions(doc.id, 'u_carol');
    await expect(restoreVersion(doc.id, 'u_carol', v.id)).rejects.toMatchObject({ status: 403 });
  });

  it('reports who else is viewing the document', async () => {
    const doc = await createDocument('u_alice', {});
    await shareDocument(doc.id, 'u_alice', { email: 'bob@ajaia.test', role: 'viewer' });
    await heartbeat(doc.id, 'u_bob');
    const p = await heartbeat(doc.id, 'u_alice');
    expect(p.viewers.map((v) => v.name)).toEqual(['Bob Chen']);
    await expect(heartbeat(doc.id, 'u_carol')).rejects.toMatchObject({ status: 404 });
  });
});
