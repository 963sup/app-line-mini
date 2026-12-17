import { isAccountMember } from './membership.ts'
import { mayManageOwners } from './ownership.ts'

type AccountGovernance = {
  id: string
  version: number
  members: ReadonlyArray<string>
  directOwners: ReadonlyArray<string>
}

/** Evaluates access to an owner namespace before a resource-specific action is considered. */
export function evaluateResourceOwnerAccess(
  subject: string,
  ownerId: string,
  facts?: AccountGovernance,
) {
  if (ownerId === subject) return { ownerId, ownerVersion: null, canManage: true }
  if (
    !ownerId.startsWith('organization:') ||
    facts?.id !== ownerId ||
    !isAccountMember(subject, facts)
  )
    return undefined
  return { ownerId, ownerVersion: facts.version, canManage: mayManageOwners(subject, facts) }
}
