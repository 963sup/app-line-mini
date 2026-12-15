import type { Enterprise } from '../enterprise/enterprise.ts'
import type { Organization } from '../organization/organization.ts'
import type { User } from '../user/user.ts'

/** Governance roots share ownership rules but have distinct legal state. */
export type GovernedAccount = Enterprise | Organization

/** Account identifies one of three source models, not a universal write aggregate. */
export type Account = User | GovernedAccount

/**
 * Interpret an already allocated governance namespace. Public requests must
 * still validate the complete ID at the contract boundary; a prefix alone
 * does not establish existence, authorization or a valid external identifier.
 */
export function governedAccountKind(id: string): GovernedAccount['kind'] | undefined {
  if (id.includes('/') || id.trim() !== id) return undefined
  if (id.startsWith('enterprise:') && id.length > 'enterprise:'.length) return 'Enterprise'
  if (id.startsWith('organization:') && id.length > 'organization:'.length) return 'Organization'
}

/** Enterprise creation must start from an Organization; Organization starts independent. */
export function governanceCreationKind(
  id: string,
  organizationId?: string,
): GovernedAccount['kind'] | undefined {
  const kind = governedAccountKind(id)
  if (
    kind === 'Enterprise' &&
    organizationId &&
    governedAccountKind(organizationId) === 'Organization'
  )
    return kind
  if (kind === 'Organization' && organizationId === undefined) return kind
}

/**
 * A governance update may carry common facts, but only Organization owns
 * affiliation, enterprise team links and repository base permission.
 * The persistence adapter enforces this even for direct source writes.
 */
export function permitsGovernancePatch(account: GovernedAccount, patch: object): boolean {
  return (
    account.kind === 'Organization' ||
    ![
      'enterpriseId',
      'enterpriseAffiliationVersion',
      'linkedTeams',
      'repositoryBasePermission',
    ].some((field) => Object.hasOwn(patch, field))
  )
}

const uuid = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}'
const ownerPattern = new RegExp('^(enterprise|organization):' + uuid + '$')
const teamPattern = new RegExp('^(enterprise|organization):' + uuid + '/' + uuid + '$')

export function isOwnerAccountId(value: unknown): value is string {
  return typeof value === 'string' && ownerPattern.test(value)
}

export function isOrganizationId(value: unknown): value is string {
  return isOwnerAccountId(value) && governedAccountKind(value) === 'Organization'
}

/** Validate the complete Enterprise identifier at a public boundary. */
export function isEnterpriseId(value: unknown): value is string {
  return isOwnerAccountId(value) && governedAccountKind(value) === 'Enterprise'
}

export function isTeamId(value: unknown): value is string {
  return typeof value === 'string' && teamPattern.test(value)
}
