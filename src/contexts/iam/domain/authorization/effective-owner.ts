type AccountGovernance = {
  version: number
  members: readonly string[]
  directOwners: readonly string[]
}

/** Membership is evaluated against the current roster of the target account. */
export function isAccountMember(
  subject: string,
  facts?: Pick<AccountGovernance, 'members'>,
): boolean {
  return facts?.members.includes(subject) === true
}

/** A direct Owner assignment is effective only while the actor remains a member. */
export function mayManageOwners(
  subject: string,
  facts: Pick<AccountGovernance, 'members' | 'directOwners'>,
) {
  return isAccountMember(subject, facts) && facts.directOwners.includes(subject)
}

/** Evaluates access to an owner namespace before a resource-specific action is considered. */
export function evaluateResourceOwnerAccess(
  subject: string,
  ownerId: string,
  facts?: AccountGovernance,
) {
  if (ownerId === subject) return { ownerId, ownerVersion: null, canManage: true }
  if (!ownerId.startsWith('organization:') || !facts || !isAccountMember(subject, facts))
    return undefined
  return { ownerId, ownerVersion: facts.version, canManage: mayManageOwners(subject, facts) }
}
