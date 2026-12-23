import type { EnterpriseAffiliation } from './organization-structure-affiliation.policy.ts'
import type { GovernanceState } from './organization-account-governance-state.aggregate.ts'
/** Stored organization default. The access policy consumes this setting only for a current member. */
type OrganizationDefault = 'none' | 'read' | 'triage' | 'write' | 'maintain' | 'admin'

/**
 * Organization is an independent governance root. Affiliation and links are
 * source facts of this Organization, not ownership by the Enterprise.
 */
export type CompanyProfile = Partial<
  Record<
    'company' | 'email' | 'twitter_username' | 'location' | 'description' | 'blog',
    string | null
  >
>
export type Organization = GovernanceState &
  EnterpriseAffiliation &
  Readonly<{
    kind: 'Organization'
    companyProfile?: CompanyProfile
    id: string
    invitations?: Array<{ enterpriseId: string; approvedBy?: string; delivery: number }>
    membersCanCreateTeams?: boolean
    publicMembers?: Array<string>
    repositoryBasePermission?: OrganizationDefault
  }>

/** Only an independent Organization can establish a new Enterprise. */
export function canEstablishEnterprise(organization: Organization): boolean {
  return !organization.enterpriseId
}
