import { governedAccountKind } from './organization-account-governance-namespace.model.ts'
import { isAccountMember } from './organization-membership.model.ts'
import { mayManageOwners } from './organization-ownership.model.ts'

import type { OwnershipSnapshot } from './organization-ownership.model.ts'

/** Evaluates access to an owner namespace before a resource-specific action is considered. */
export function evaluateResourceOwnerAccess(
  subject: string,
  ownerId: string,
  facts?: OwnershipSnapshot,
) {
  if (ownerId === subject) return { ownerId, ownerVersion: null, canManage: true }
  if (
    governedAccountKind(ownerId) !== 'Organization' ||
    facts?.id !== ownerId ||
    !isAccountMember(subject, facts)
  )
    return undefined
  return { ownerId, ownerVersion: facts.version, canManage: mayManageOwners(subject, facts) }
}
