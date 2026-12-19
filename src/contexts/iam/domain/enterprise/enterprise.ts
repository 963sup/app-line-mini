import type { GovernanceState } from '../ownership/governance-state.ts'

/**
 * Enterprise is a governance root, never an affiliated Organization.
 * Its child Organizations own their affiliation; the list is a projection.
 */
export type Enterprise = GovernanceState & {
  kind: 'Enterprise'
  id: string
  enterpriseId?: never
  enterpriseAffiliationVersion?: never
  linkedTeams?: never
  teamLinkVersions?: never
  repositoryBasePermission?: never
}
