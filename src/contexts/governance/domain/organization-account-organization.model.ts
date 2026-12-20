import type { EnterpriseAffiliation } from './organization-structure-affiliation.model.ts'
import type { GovernanceState } from './organization-account-governance-state.model.ts'
/** Stored organization default. The access policy consumes this setting only for a current member. */
type OrganizationDefault = 'none' | 'read' | 'triage' | 'write' | 'maintain' | 'admin'

/**
 * Organization is an independent governance root. Affiliation and links are
 * source facts of this Organization, not ownership by the Enterprise.
 */
export type Organization = GovernanceState &
  EnterpriseAffiliation & {
    kind: 'Organization'
    id: string
    membersCanCreateTeams?: boolean
    publicMembers?: Array<string>
    repositoryBasePermission?: OrganizationDefault
  }

/** Only an independent Organization can establish a new Enterprise. */
export function canEstablishEnterprise(organization: Organization): boolean {
  return !organization.enterpriseId
}
