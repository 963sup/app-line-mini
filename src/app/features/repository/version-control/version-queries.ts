import { useRepository } from '../use-repository'
import { queryOptions } from '@tanstack/react-query'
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
  return useRepository().useView('versions', { ...options, enabled })
}
