const scope = (subject: string, repositoryId: string) =>
  ['contract', subject, repositoryId] as const
export const contractKeys = {
  scope,
  detail: (subject: string, repositoryId: string, id?: string) =>
    [...scope(subject, repositoryId), id ?? null] as const,
}
