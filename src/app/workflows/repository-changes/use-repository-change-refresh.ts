import { viewerQueries } from '../../query/query-policy.ts'
import type { QueryClient } from '@tanstack/react-query'
import { useQueryClient } from '@tanstack/react-query'
import { browseScope } from '../../features/repository/query-keys.ts'
import { refreshFamilies, refreshMatching, refreshSources } from '../../query/refresh.ts'
import { projectKeys } from '../../features/project/query-keys.ts'
import { resourceDirectoryScope } from '../../features/account/query-keys.ts'

/** Both owners can change, but the selected viewer's projections alone are revalidated. */
export function refreshAfterRepositoryTransfer(client: QueryClient, subject: string) {
  return refreshMatching(
    client,
    viewerQueries(subject, (operation) => operation.startsWith('account.')),
  )
}

export function useRepositoryChangeRefresh(subject: string) {
  const client = useQueryClient()
  const projects = projectKeys.ownerScope(subject)
  return {
    refreshProjects: () => refreshFamilies(client, [projects]),
    refreshAfterAccessChange: async () => {
      await Promise.all([
        refreshFamilies(client, [projects, resourceDirectoryScope(subject)]),
        refreshSources(client, [browseScope(subject)]),
      ])
    },
    refreshAfterTransfer: () => refreshAfterRepositoryTransfer(client, subject),
  }
}
