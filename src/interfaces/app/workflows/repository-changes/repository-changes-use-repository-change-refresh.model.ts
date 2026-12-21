import { viewerQueries } from '../../query/query-policy.model.ts'
import { useQueryClient } from '@tanstack/react-query'
import { browseScope } from '../../features/repository/repository-query-keys.model.ts'
import {
  refreshFamilies,
  refreshMatching,
  refreshSources,
} from '../../query/query-refresh.model.ts'
import { projectKeys } from '../../features/project/project-query-keys.model.ts'
import { resourceDirectoryScope } from '../../features/account/account-query-keys.model.ts'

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
    // Both owners can change, but only the selected viewer's projections are revalidated.
    refreshAfterTransfer: () =>
      refreshMatching(
        client,
        viewerQueries(subject, (operation) => operation.startsWith('account.')),
      ),
  }
}
