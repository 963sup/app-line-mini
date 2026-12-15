import { useRepository } from '../use-repository'
import { queryOptions } from '@tanstack/react-query'
import { run as readSubscription } from '../../../../routes/functions/repository/subscription/read-subscription.functions'
import { repositoryWatchKey } from '../query-keys'

/** Revalidate the watch relationship and its source events through the same query. */
function repositoryWatchOptions(scope: { subject: string; repositoryId: string }) {
  return queryOptions({
    queryKey: repositoryWatchKey(scope),
    queryFn: async ({ signal }) => {
      const result = await readSubscription({ data: scope, signal })
      if (result.status !== 'ok') throw result
      return result
    },
  })
}

export function useRepositoryWatch(scope: { subject: string; repositoryId: string }) {
  return useRepository().useView('watch', repositoryWatchOptions(scope))
}
