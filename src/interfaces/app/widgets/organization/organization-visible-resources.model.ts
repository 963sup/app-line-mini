/** Counts distinct visible source resources when both independently authorized observations are available. */
export function organizationVisibility(
  repositories: ReadonlyArray<{ id: string }> | undefined,
  projects: ReadonlyArray<{ id: string }> | undefined,
) {
  if (!repositories || !projects) return undefined
  return {
    repositories: new Set(repositories.map(({ id }) => id)).size,
    projects: new Set(projects.map(({ id }) => id)).size,
  }
}
