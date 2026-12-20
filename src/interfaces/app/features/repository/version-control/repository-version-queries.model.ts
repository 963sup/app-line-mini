import { useRepository } from '../repository-use-repository.model'
import type { VersionScope } from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'
import { run as readVersionControl } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/version-control/read-version-control.functions'

/** The workspace and insights share a single actor/owner/repository-scoped source query. */
export const versionKey = (scope: VersionScope) => [
  'repository.versions',
  scope.subject,
  scope.ownerId,
  scope.repositoryId,
]

export function useVersions(scope: VersionScope, enabled = true) {
  return useRepository().useView('versions', {
    enabled,
    queryKey: versionKey(scope),
    queryFn: async ({ signal }) => {
      const result = await readVersionControl({ data: scope, signal })
      if (result.status !== 'ok') throw result
      return result
    },
  })
}
