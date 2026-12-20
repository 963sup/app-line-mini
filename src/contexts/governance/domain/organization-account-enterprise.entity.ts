import { validTeamRoster } from './organization-account-team-roster.specification.ts'
import type { Team } from './organization-account-team.entity.ts'
import { governedAccountKind } from './organization-account-governance-namespace.vo.ts'
import type { GovernanceState } from './organization-account-governance-state.aggregate.ts'

/**
 * Enterprise is a governance root, never an affiliated Organization.
 * Its child Organizations own their affiliation; the list is a projection.
 */
export type Enterprise = Omit<GovernanceState, 'teams'> &
  Readonly<{
    teams?: Array<EnterpriseTeam>
    kind: 'Enterprise'
    id: string
    enterpriseId?: never
    enterpriseAffiliationVersion?: never
    linkedTeams?: never
    teamLinkVersions?: never
    repositoryBasePermission?: never
  }>

export type EnterpriseTeam = Team &
  Readonly<{
    visible: true
    parentTeamId?: never
    pendingParent?: never
    maintainers?: never
  }>

export function isEnterpriseRoster(id: string, teams: Array<Team>): teams is Array<EnterpriseTeam> {
  return governedAccountKind(id) === 'Enterprise' && validTeamRoster(id, teams)
}
