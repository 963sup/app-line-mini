import { mayManageOwners } from '../contexts/iam/composition/account-access.server.ts'
import { firestoreOwnership } from '../contexts/account/composition/persistence.server.ts'
import { identityFirestore } from '../integrations/firebase/admin/identity.server.ts'

// Initial resource policy: personal owner or current organization membership.
export async function workspaceAccess(subject: string, ownerId: string) {
  if (ownerId === subject) return { ownerId, ownerVersion: null, canManage: true }
  if (!ownerId.startsWith('organization:')) return undefined
  const facts = await firestoreOwnership(identityFirestore()).read(ownerId)
  if (!facts?.members.includes(subject)) return undefined
  return {
    ownerId,
    ownerVersion: facts.version,
    canManage: mayManageOwners(subject, facts),
    members: facts.members,
  }
}

// Writes carry the observed ownership version into the resource transaction.
export async function workspaceWriteOwner(subject: string, organizationId?: string) {
  if (organizationId === undefined) return { id: subject }
  if (!organizationId.startsWith('organization:')) return undefined
  const access = await workspaceAccess(subject, organizationId)
  return access?.canManage && access.ownerVersion !== null
    ? { id: access.ownerId, version: access.ownerVersion }
    : undefined
}
