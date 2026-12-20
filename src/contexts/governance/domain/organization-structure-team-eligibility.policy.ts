import type { OwnershipFacts } from './organization-ownership.model.ts'
import type { RepositoryLink } from './organization-structure-repository-links.model.ts'
import type { Team } from './organization-account-team.model.ts'
import { isAccountMember } from './organization-membership.model.ts'
import type { Organization } from './organization-account-organization.model.ts'

/** Current account facts must identify the source account, not just its version or roster. */
export type RepositoryAccessFacts = OwnershipFacts & {
  id: string
  enterpriseId?: string | null
  enterpriseAffiliationVersion?: number
  repositoryBasePermission?: Organization['repositoryBasePermission']
  repositoryLinks?: Array<Pick<RepositoryLink, 'id' | 'grantScope' | 'members' | 'incarnation'>>
  teams?: Array<Pick<Team, 'id' | 'incarnation' | 'parentTeamId' | 'ownerAccountId' | 'members'>>
}

/**
 * Resolve grant-bearing teams from one roster snapshot. A team filter starts
 * only at a direct membership. Ancestors confer repository access, not membership.
 */
export function repositoryTeamIncarnations(
  ownerId: string,
  subject: string,
  account?: RepositoryAccessFacts,
  teamId?: string,
) {
  const result = new Map<string, string>()
  if (account?.id !== ownerId || !isAccountMember(subject, account)) return result
  for (const link of account.repositoryLinks ?? []) {
    if (
      link.incarnation &&
      link.grantScope === ownerId &&
      (!teamId || teamId === link.id) &&
      link.members.includes(subject)
    )
      result.set(link.id, link.incarnation)
  }
  if (!account.teams) return result
  const teams = new Map(
    account.teams
      .filter((t) => t.incarnation && t.ownerAccountId === ownerId)
      .map((t) => [t.id, t]),
  )
  for (const team of teams.values()) {
    if ((teamId && team.id !== teamId) || !team.members.includes(subject)) continue
    result.set(team.id, team.incarnation)
    if (!ownerId.startsWith('organization:')) continue
    // A broken or cyclic chain cannot establish inherited access.
    const ancestors = new Set<typeof team>()
    let parent = team.parentTeamId
    while (parent) {
      const next = teams.get(parent)
      if (!next || ancestors.has(next)) break
      ancestors.add(next)
      parent = next.parentTeamId
    }
    if (!parent) for (const ancestor of ancestors) result.set(ancestor.id, ancestor.incarnation)
  }
  return result
}
