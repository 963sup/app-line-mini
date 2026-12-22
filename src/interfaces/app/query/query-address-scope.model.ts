export const accountManagementScope = (subject: string, accountId: string) =>
  ['account.management', subject, accountId] as const

export const addressScope = (subject: string, ownerId: string) =>
  [...accountManagementScope(subject, ownerId), 'address'] as const

/** Viewer-wide lookups must be revalidated when account access changes. */
export const accountLookupOperations = {
  slug: 'account.slug.resolve',
  username: 'account.username.resolve',
  profile: 'account.public-profile',
} as const
