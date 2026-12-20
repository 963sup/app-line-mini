import { governedAccountKind } from './organization-account-governance-namespace.vo.ts'
import { permitsTeamParent } from './organization-structure-hierarchy.policy.ts'
import type { Team } from './organization-account-team.entity.ts'

/** Reject malformed snapshots before deriving access. The account namespace owns the team kind. */
export function validTeamRoster(accountId: string, teams: Array<Team>): boolean {
  const enterprise = governedAccountKind(accountId) === 'Enterprise'
  const seen = new Set<string>()
  for (const team of teams) {
    if (
      team.ownerAccountId !== accountId ||
      !team.id.startsWith(accountId + '/') ||
      !team.incarnation ||
      seen.has(team.id)
    )
      return false
    seen.add(team.id)
    if (enterprise) {
      if (
        team.visible !== true ||
        team.parentTeamId !== undefined ||
        team.pendingParent !== undefined ||
        team.maintainers !== undefined
      )
        return false
    } else if (
      team.parentTeamId !== undefined &&
      (!team.visible ||
        !team.parentTeamId ||
        !permitsTeamParent(teams, accountId, team.id, team.parentTeamId))
    )
      return false
  }
  return true
}
