import { describe, expect, it } from 'vitest';
import { canDelete, canEdit, canManageSharing, canView, resolveRole } from '@/lib/access';

describe('resolveRole', () => {
  const doc = { owner_id: 'u_alice' };
  it('gives the owner full control', () => {
    const r = resolveRole(doc, 'u_alice');
    expect(r).toBe('owner');
    expect([canView(r), canEdit(r), canManageSharing(r), canDelete(r)]).toEqual([true, true, true, true]);
  });
  it('lets an editor edit but not share or delete', () => {
    const r = resolveRole(doc, 'u_bob', { role: 'editor' });
    expect([canView(r), canEdit(r), canManageSharing(r), canDelete(r)]).toEqual([true, true, false, false]);
  });
  it('keeps a viewer read-only', () => {
    const r = resolveRole(doc, 'u_bob', { role: 'viewer' });
    expect([canView(r), canEdit(r)]).toEqual([true, false]);
  });
  it('denies everything to a user without a share', () => {
    expect(canView(resolveRole(doc, 'u_carol'))).toBe(false);
  });
});
