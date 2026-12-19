import { governedAccountKind } from '../account/governance-namespace.ts'
import { isAccountMember } from '../membership/membership.ts'
import { mayManageOwners } from './ownership.ts'

import type { OwnershipSnapshot } from './ownership.ts'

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
