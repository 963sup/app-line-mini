import { governedAccountKind } from './organization-account-governance-namespace.model.ts'

type Membership = {
  memberId: string
  kind: 'Enterprise' | 'Organization'
  id: string
  enterpriseId?: string | null
}

/**
 * Consume one current IAM membership snapshot, including linked-team entries.
 * A direct enterprise roster entry alone supplies no organization. This projection
 * grants neither entry into the enterprise account nor access to a repository.
 */
export function enterpriseMembershipSources(
  subject: string,
  memberships: ReadonlyArray<Membership>,
): ReadonlyMap<string, ReadonlySet<string>> {
  const sources = new Map<string, Set<string>>()
  for (const { memberId, kind, id, enterpriseId } of memberships) {
    if (
      memberId !== subject ||
      kind !== 'Organization' ||
      governedAccountKind(id) !== 'Organization' ||
      !enterpriseId ||
      governedAccountKind(enterpriseId) !== 'Enterprise'
    )
      continue
    const organizations = sources.get(enterpriseId) ?? new Set<string>()
    organizations.add(id)
    sources.set(enterpriseId, organizations)
  }
  return sources
}
