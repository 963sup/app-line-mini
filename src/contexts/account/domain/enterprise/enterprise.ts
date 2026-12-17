import type { GovernanceState } from '../../../relationship/contracts/index.ts'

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
  repositoryBasePermission?: never
}
