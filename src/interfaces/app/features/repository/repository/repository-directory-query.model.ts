import { useRepository } from '../repository-use-repository.model'
import { readRepositoryList } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/repository/list-repositories.functions'

/** Directory consumers follow the authorized RPC projection, including summary-only rows. */
export type RepositoryDirectoryEntry = Extract<
  Awaited<ReturnType<typeof readRepositoryList>>,
  { status: 'ok' }
>['repositories'][number]

/** Personal and organization lists both use the named read with current authorization. */
export function useRepositoryList(
  subject: string,
  ownerId: string,
  teamId?: string,
  repositoryId?: string,
) {
  const { sources, useView } = useRepository()
  return useView('directory', {
    queryKey: sources.list(subject, ownerId, teamId, repositoryId),
    queryFn: async ({ signal }) => {
      const result = await readRepositoryList({
        data: { subject, ownerId, teamId, repositoryId },
        signal,
      })
      if (result.status !== 'ok') throw result
      return result
    },
  })
}

export function useOutsideRepositories(subject: string) {
  const { sources, useView } = useRepository()
  return useView('directory', {
    queryKey: [...sources.list(subject, subject), { outside: true }],
    queryFn: async ({ signal }) => {
      const result = await readRepositoryList({
        data: { subject, ownerId: subject, outside: true },
        signal,
      })
      if (result.status !== 'ok') throw result
      return result.repositories.flatMap((row) =>
        row.outsideOwnerId && row.collaborationRole && !row.summaryOnly
          ? [
              {
                id: row.id,
                name: row.name,
                ownerId: row.outsideOwnerId,
                role: row.collaborationRole,
              },
            ]
          : [],
      )
    },
  })
}
