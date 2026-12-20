import type { OwnershipFacts } from './organization-ownership.policy.ts'
import type { EnterpriseAffiliation } from './organization-structure-affiliation.policy.ts'
import { effectiveDirectOwners } from './organization-ownership.policy.ts'
import { repositoryLink } from './organization-structure-repository-links.policy.ts'
import type { RepositoryLink } from './organization-structure-repository-links.policy.ts'
import { governedAccountKind } from './organization-account-governance-namespace.vo.ts'
import type { Team } from './organization-account-team.entity.ts'

/** Membership uses only the roster-bearing fields of its source team. */
export type TeamMembership = Pick<
  Team,
  | 'id'
  | 'incarnation'
  | 'name'
  | 'ownerAccountId'
  | 'members'
  | 'maintainers'
  | 'visible'
  | 'parentTeamId'
>

export type MembershipRoster = OwnershipFacts &
  Readonly<{
    id: string
    version: number
    publicMembers?: Array<string>
    teams?: Array<TeamMembership>
  }>

/** Team assignment requires the target to be in the account roster at the same version. */
export type TeamMemberRole = 'member' | 'maintainer'

/** Both rosters must still support a maintainer, including during roster replacement. */
export function effectiveMaintainers(team: TeamMembership, members: ReadonlyArray<string>) {
  return (
    team.maintainers?.filter((uid) => team.members.includes(uid) && members.includes(uid)) ?? []
  )
}

export function maintainsTeam(
  subject: string,
  state: Pick<MembershipRoster, 'id' | 'members' | 'teams'>,
  teamId: string,
) {
  return (
    governedAccountKind(state.id) === 'Organization' &&
    !!state.teams?.some(
      (t) =>
        t.ownerAccountId === state.id &&
        t.id === teamId &&
        effectiveMaintainers(t, state.members).includes(subject),
    )
  )
}
export function updateTeamMembership(
  teams: ReadonlyArray<TeamMembership>,
  accountId: string,
  accountMembers: ReadonlyArray<string>,
  action: 'grant' | 'revoke',
  teamId: string,
  userId: string,
  role?: TeamMemberRole,
) {
  const team = teams.find((entry) => entry.id === teamId && entry.ownerAccountId === accountId)
  if (!team || !accountMembers.includes(userId)) return
  if (
    role !== undefined &&
    (action !== 'grant' ||
      governedAccountKind(accountId) !== 'Organization' ||
      !team.members.includes(userId) ||
      !['member', 'maintainer'].includes(role))
  )
    return
  const maintainers = new Set(effectiveMaintainers(team, accountMembers))
  if (role === 'maintainer') maintainers.add(userId)
  if (role === 'member' || action === 'revoke') maintainers.delete(userId)
  const members = new Set(team.members)
  if (
    action === 'grant' &&
    governedAccountKind(accountId) === 'Enterprise' &&
    !members.has(userId) &&
    members.size >= 5000
  )
    return
  if (action === 'grant') members.add(userId)
  else members.delete(userId)
  return teams.map((entry) =>
    entry === team
      ? {
          ...entry,
          members: [...members],
          ...((team.maintainers || role) && { maintainers: [...maintainers] }),
        }
      : entry,
  )
}

/** Membership is evaluated against the current roster of the target account. */
export function isAccountMember(
  subject: string,
  facts?: { members: ReadonlyArray<string> },
): boolean {
  return facts?.members.includes(subject) === true
}

type EnterpriseRoster = {
  id: string
  kind: 'Enterprise' | 'Organization'
  members: Array<string>
  teams?: Array<
    Pick<Team, 'id' | 'ownerAccountId' | 'members' | 'incarnation' | 'visible'> & { name?: string }
  >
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
  T extends OwnershipFacts & EnterpriseAffiliation & { id?: string },
>(account: T, enterprise?: EnterpriseRoster): T & { repositoryLinks?: Array<RepositoryLink> } {
  if (
    !enterprise ||
    enterprise.kind !== 'Enterprise' ||
    enterprise.id !== account.enterpriseId ||
    !account.linkedTeams?.length
  )
    return account
  const links = new Set(account.linkedTeams)
  const members = new Set(account.members)
  const repositoryLinks: Array<RepositoryLink> = []
  const eligible = new Set(enterprise.members)
  for (const team of enterprise.teams ?? []) {
    if (team.ownerAccountId !== enterprise.id || !links.has(team.id)) continue
    for (const uid of team.members) if (eligible.has(uid)) members.add(uid)
    const link = repositoryLink(account, team, eligible)
    if (link) repositoryLinks.push(link)
  }
  return {
    ...account,
    ...(repositoryLinks.length && { repositoryLinks }),
    members: [...members],
    directOwners: effectiveDirectOwners(account),
  }
}
