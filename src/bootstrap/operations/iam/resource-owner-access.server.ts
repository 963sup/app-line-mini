/** @publicServerContract */
import { mayManageOwners } from './account-access.server.ts'
import { readAccountOwnership } from '../account/collaboration.server.ts'

// Initial resource policy: personal owner or current organization membership.
export async function readResourceOwnerAccess(subject: string, ownerId: string) {
  if (ownerId === subject) return { ownerId, ownerVersion: null, canManage: true }
  if (!ownerId.startsWith('organization:')) return undefined
  const facts = await readAccountOwnership(ownerId)
  if (!facts?.members.includes(subject)) return undefined
  return {
    ownerId,
    ownerVersion: facts.version,
    canManage: mayManageOwners(subject, facts),
    members: facts.members,
  }
}

// Writes carry the observed ownership version into the resource transaction.
export async function resolveResourceWriteOwner(subject: string, organizationId?: string) {
  if (organizationId === undefined) return { id: subject }
  if (!organizationId.startsWith('organization:')) return undefined
  const access = await readResourceOwnerAccess(subject, organizationId)
  return access?.canManage && access.ownerVersion !== null
    ? { id: access.ownerId, version: access.ownerVersion }
    : undefined
}
