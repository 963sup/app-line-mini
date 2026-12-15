import { queryOptions } from '@tanstack/react-query'
import type { VersionScope } from '../../../../contexts/repository/contracts/client.ts'
import { run as readVersionControl } from '../../../../routes/functions/repository/version-control/read-version-control.functions'

/** The workspace and insights share a single actor/owner/repository-scoped source query. */
export function versionOptions(scope: VersionScope) {
  return queryOptions({
    queryKey: ['repository.versions', scope.subject, scope.ownerId, scope.repositoryId],
    queryFn: async ({ signal }) => {
      const result = await readVersionControl({ data: scope, signal })
      if (result.status !== 'ok') throw result
      return result
    },
  })
}
