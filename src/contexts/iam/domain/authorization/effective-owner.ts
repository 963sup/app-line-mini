type AccountGovernance = {
  version: number
  members: ReadonlyArray<string>
  directOwners: ReadonlyArray<string>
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

type EnterpriseRoster = {
  id: string
  kind: 'Enterprise' | 'Organization'
  members: Array<string>
  teams?: Array<{ id: string; ownerAccountId: string; members: Array<string> }>
}

/** Only the current enterprise roster and its own teams can supply membership. */
export function enterpriseMembershipTeams(enterprise: EnterpriseRoster, subject: string) {
  if (enterprise.kind !== 'Enterprise' || !isAccountMember(subject, enterprise)) return []
  return (enterprise.teams ?? []).filter(
    (team) => team.ownerAccountId === enterprise.id && team.members.includes(subject),
  )
}

/** Read-only projection. Never promote an indirect member to Owner or persist the union. */
export function effectiveMembership<
  T extends {
    enterpriseId?: string | null
    linkedTeams?: Array<string>
    members: Array<string>
    directOwners: Array<string>
  },
>(account: T, enterprise?: EnterpriseRoster) {
  if (
    !enterprise ||
    enterprise.kind !== 'Enterprise' ||
    enterprise.id !== account.enterpriseId ||
    !account.linkedTeams?.length
  )
    return account
  const links = new Set(account.linkedTeams)
  const members = new Set(account.members)
  const eligible = new Set(enterprise.members)
  for (const team of enterprise.teams ?? []) {
    if (team.ownerAccountId !== enterprise.id || !links.has(team.id)) continue
    for (const uid of team.members) if (eligible.has(uid)) members.add(uid)
  }
  return {
    ...account,
    members: [...members],
    directOwners: account.directOwners.filter((uid) => account.members.includes(uid)),
  }
}
