import type { EnterpriseAffiliation } from '../relationship/affiliation.ts'
import type { GovernanceState } from '../ownership/governance-state.ts'
import type { RepositoryBasePermission } from '../relationship/role.ts'

/**
 * Organization is an independent governance root. Affiliation and links are
 * source facts of this Organization, not ownership by the Enterprise.
 */
export type Organization = GovernanceState &
  EnterpriseAffiliation & {
    kind: 'Organization'
    id: string
    publicMembers?: Array<string>
    repositoryBasePermission?: RepositoryBasePermission
  }

/** Only an independent Organization can establish a new Enterprise. */
export function canEstablishEnterprise(organization: Organization): boolean {
  return !organization.enterpriseId
}
