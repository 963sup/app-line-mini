import type { GovernanceState } from '../ownership/ownership.ts'

export type RepositoryBasePermission = 'none' | 'read' | 'triage' | 'write' | 'maintain' | 'admin'

/** Affiliation and enterprise team references belong to the Organization. */
export type EnterpriseAffiliation = {
  enterpriseId?: string | null
  enterpriseAffiliationVersion?: number
  linkedTeams?: Array<string>
}

/**
 * Organization is an independent governance root. Affiliation and links are
 * source facts of this Organization, not ownership by the Enterprise.
 */
export type Organization = GovernanceState &
  EnterpriseAffiliation & {
    kind: 'Organization'
    id: string
    repositoryBasePermission?: RepositoryBasePermission
  }

/** Only an independent Organization can establish a new Enterprise. */
export function canEstablishEnterprise(organization: Organization): boolean {
  return !organization.enterpriseId
}
