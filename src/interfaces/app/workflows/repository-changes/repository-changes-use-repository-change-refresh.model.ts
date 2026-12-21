import { viewerQueries } from '../../query/query-policy.model.ts'
import { useQueryClient } from '@tanstack/react-query'
import {
  browseScope,
  repositoryKeys,
} from '../../features/repository/repository-query-keys.model.ts'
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

/** Watch policy changes also affect the repository contributor projection. */
export function useRefreshWatchContributors(subject: string) {
  const client = useQueryClient()
  return (repositoryId: string) =>
    refreshFamilies(client, [repositoryKeys.contributorViews(subject, repositoryId)])
}
