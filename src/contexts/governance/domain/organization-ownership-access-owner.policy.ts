import { governedAccountKind } from './organization-account-governance-namespace.vo.ts'
import { isAccountMember } from './organization-membership.aggregate.ts'
import { mayManageOwners } from './organization-ownership.policy.ts'

import type { OwnershipSnapshot } from './organization-ownership.policy.ts'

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
