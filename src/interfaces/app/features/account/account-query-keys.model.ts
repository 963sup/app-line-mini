import type { ResourceView } from '../../../../contexts/governance/contracts/iam-client.api'

export const accountDirectoryScope = (subject: string) =>
  ['account.list-my-accounts', subject] as const

export const accountManagementScope = (subject: string, accountId: string) =>
  ['account.management', subject, accountId] as const

export const addressScope = (subject: string, ownerId: string) =>
  [...accountManagementScope(subject, ownerId), 'address'] as const

export const resourceDirectoryScope = (subject: string) => ['account.resources', subject] as const
export const searchScope = (subject: string, ownerId: string | null) =>
  [...resourceDirectoryScope(subject), 'search', ownerId] as const
export const resourceListKey = (subject: string, view: ResourceView, cursor: string | undefined) =>
  [...resourceDirectoryScope(subject), 'all', view, cursor] as const

/** Viewer-wide lookups must be revalidated when account access changes. */
export const accountLookupOperations = {
  slug: 'account.slug.resolve',
  username: 'account.username.resolve',
  profile: 'account.public-profile',
} as const
