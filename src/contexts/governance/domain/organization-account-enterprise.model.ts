import { validTeamRoster } from './organization-account-team.model.ts'
import type { Team } from './organization-account-team.model.ts'
import { governedAccountKind } from './organization-account-governance-namespace.model.ts'
import type { GovernanceState } from './organization-account-governance-state.model.ts'

/**
 * Enterprise is a governance root, never an affiliated Organization.
 * Its child Organizations own their affiliation; the list is a projection.
 */
export type Enterprise = Omit<GovernanceState, 'teams'> & {
  teams?: Array<EnterpriseTeam>
  kind: 'Enterprise'
  id: string
  enterpriseId?: never
  enterpriseAffiliationVersion?: never
  linkedTeams?: never
  teamLinkVersions?: never
  repositoryBasePermission?: never
}

export type EnterpriseTeam = Team & {
  visible: true
  parentTeamId?: never
  pendingParent?: never
  maintainers?: never
}

export function isEnterpriseRoster(id: string, teams: Array<Team>): teams is Array<EnterpriseTeam> {
  return governedAccountKind(id) === 'Enterprise' && validTeamRoster(id, teams)
}
