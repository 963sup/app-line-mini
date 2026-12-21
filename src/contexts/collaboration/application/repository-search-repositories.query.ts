import { matching } from '../../governance/contracts/organization-public.api.ts'

export async function searchRepositories(
  subject: string,
  term: string,
  owners: ReadonlySet<string>,
  read: (ownerId: string, subject: string) => Promise<Array<{ id: string; name: string }>>,
  directlyGranted: Array<{ id: string; ownerId: string; name: string }>,
) {
  let repositories: Array<{ id: string; ownerId: string; kind: 'repository'; title: string }> =
    matching(
      directlyGranted
        .filter((repository) => !owners.has(repository.ownerId))
        .map(({ id, ownerId, name }) => ({
          kind: 'repository' as const,
          id,
          ownerId,
          title: name,
        })),
      term,
    )
  for (const owner of owners) {
    const repos = await read(owner, subject)
    repositories = matching(
      [
        ...repositories,
        ...repos.map(({ id, name }) => ({
          kind: 'repository' as const,
          id,
          ownerId: owner,
          title: name,
        })),
      ],
      term,
    )
  }
  return repositories
}
