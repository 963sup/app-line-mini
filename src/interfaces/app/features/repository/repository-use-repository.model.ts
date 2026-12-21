import { useQueryClient } from '@tanstack/react-query'
import type { QueryClient, QueryKey } from '@tanstack/react-query'
import { scopedOperations } from '../../query/query-policy.model'
import { useRepositoryScope } from '../../query/query-repository-scope.model'
import type { RepositoryScope } from '../../query/query-repository-scope.model'
import { commands } from './commands/repository-commands.entry'
import type { RepositoryCommand } from './commands/repository-commands.entry'
import { repositoryKeys } from './repository-query-keys.model'
import { refreshSources } from '../../query/query-refresh.model'

type RepositoryView =
  | 'directory'
  | 'overview'
  | 'insights'
  | 'versions'
  | 'issues'
  | 'timeline'
  | 'discussions'
  | 'contributors'
  | 'workflow'
  | 'runs'
  | 'usage'
  | 'labels'
  | 'milestones'
  | 'wiki'
  | 'templates'
  | 'receipt'
  | 'access'
  | 'location'
  | 'stars'
  | 'notifications'
  | 'profile'
  | 'watch'
  | 'feed'
  | 'browse'

const { useView, usePagedView, useCommand } = scopedOperations<RepositoryView, RepositoryCommand>(
  useRepositoryScope,
)
/** A standalone directory/profile read carries identity in its named key.
 * A repository command must target the resource that mounted the controls. */
export function useRepository() {
  const scope = useRepositoryScope()
  const client = useQueryClient()
  return {
    scope,
    sources: repositoryKeys,
    commands,
    useView,
    usePagedView,
    useCommand,
    execute<T, TResult>(
      command: (client: QueryClient, target: RepositoryScope, input: T) => Promise<TResult>,
      target: RepositoryScope,
      input: T,
    ) {
      if (
        scope &&
        (scope.subject !== target.subject ||
          scope.ownerId !== target.ownerId ||
          scope.repositoryId !== target.repositoryId)
      )
        return Promise.reject(new Error('Repository scope changed'))
      return command(client, scope ?? target, input)
    },
    refresh: (...keys: Array<QueryKey>) => refreshSources(client, keys),
  }
}
