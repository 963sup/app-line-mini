const actor = (subject: string) => ['contract', subject] as const
const scope = (subject: string, repositoryId: string) => [...actor(subject), repositoryId] as const
export const contractKeys = {
  actor,
  scope,
  detail: (subject: string, repositoryId: string, id?: string) =>
    [...scope(subject, repositoryId), id ?? null] as const,
}
