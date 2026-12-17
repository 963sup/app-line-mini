import type {
  EnterpriseAffiliation,
  GovernanceState,
  RepositoryBasePermission,
} from '../../../relationship/contracts/index.ts'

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
