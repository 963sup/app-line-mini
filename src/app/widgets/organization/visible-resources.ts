/** Counts distinct visible source resources when both independently authorized observations are available. */
export function organizationVisibility(
  repositories: readonly { id: string }[] | undefined,
  projects: readonly { id: string }[] | undefined,
) {
  if (!repositories || !projects) return undefined
  return {
    repositories: new Set(repositories.map(({ id }) => id)).size,
    projects: new Set(projects.map(({ id }) => id)).size,
  }
}
