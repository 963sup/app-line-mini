import { governedAccountKind } from './organization-account-governance-namespace.model.ts'

/** Account scope for directory queries. Each resource source still authorizes its own results. */
export function directoryOwners<T extends { id: string }>(
  subject: string,
  ownerId: string | undefined,
  memberships: ReadonlyArray<T>,
) {
  if (ownerId) return { organizations: [], owners: new Set([ownerId]) }
  const organizations = memberships.filter(({ id }) => governedAccountKind(id) === 'Organization')
  return { organizations, owners: new Set([subject, ...organizations.map(({ id }) => id)]) }
}
