/** Ordered from the least privileged assignment to the most privileged. */
export const repositoryRoles = ['read', 'triage', 'write', 'maintain', 'admin'] as const
export type RepositoryRole = (typeof repositoryRoles)[number]
