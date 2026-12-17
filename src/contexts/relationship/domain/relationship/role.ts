/** Ordered from the least privileged assignment to the most privileged. */
export const repositoryRoles = ['read', 'triage', 'write', 'maintain', 'admin'] as const
export type RepositoryRole = (typeof repositoryRoles)[number]

/** Organization base access may explicitly grant no repository role. */
export type RepositoryBasePermission = 'none' | RepositoryRole

/** Validate a concrete repository role, excluding the no-role sentinel. */
export function isRepositoryRole(value: unknown): value is RepositoryRole {
  return repositoryRoles.some((role) => role === value)
}
