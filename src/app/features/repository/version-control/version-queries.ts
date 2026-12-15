import { useSourceUpdates } from '../live'
import { queryOptions, useQuery } from '@tanstack/react-query'
import type { VersionScope } from '../../../../contexts/repository/contracts/client.ts'
import { run as readVersionControl } from '../../../../routes/functions/repository/version-control/read-version-control.functions'

/** The workspace and insights share a single actor/owner/repository-scoped source query. */
export const versionKey = (scope: VersionScope) => [
  'repository.versions',
  scope.subject,
  scope.ownerId,
  scope.repositoryId,
]
function versionOptions(scope: VersionScope) {
  return queryOptions({
    queryKey: versionKey(scope),
    queryFn: async ({ signal }) => {
      const result = await readVersionControl({ data: scope, signal })
      if (result.status !== 'ok') throw result
      return result
    },
  })
}

export function useVersions(scope: VersionScope, enabled = true) {
  const options = versionOptions(scope)
  useSourceUpdates(
    scope.subject,
    [{ channel: 'versions', id: scope.repositoryId }],
    enabled ? options.queryKey : undefined,
  )
  return useQuery({ ...options, enabled, retry: false, staleTime: 1000 })
}
