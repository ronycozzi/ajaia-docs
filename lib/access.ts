export type ShareRole = 'editor' | 'viewer';
export type Role = 'owner' | ShareRole | null;

/** Resolve what a user may do with a document. Pure, so it is easy to test. */
export function resolveRole(
  doc: { owner_id: string },
  userId: string,
  share?: { role: ShareRole } | null,
): Role {
  if (doc.owner_id === userId) return 'owner';
  if (share) return share.role;
  return null;
}

export const canView = (r: Role) => r !== null;
export const canEdit = (r: Role) => r === 'owner' || r === 'editor';
export const canManageSharing = (r: Role) => r === 'owner';
export const canDelete = (r: Role) => r === 'owner';
