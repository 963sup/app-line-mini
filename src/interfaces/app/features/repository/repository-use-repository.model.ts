import { useContext } from 'react'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  InfiniteData,
  QueryClient,
  QueryKey,
  UseInfiniteQueryOptions,
  UseMutationOptions,
  UseQueryOptions,
} from '@tanstack/react-query'
import { RepositoryScopeContext } from './repository-scope.model'
import type { RepositoryScope } from './repository-scope.model'
import { views } from './views/repository-views.entry'
import type { RepositoryView } from './views/repository-views.entry'
import { commands } from './commands/repository-commands.entry'
import type { RepositoryCommand } from './commands/repository-commands.entry'
import { repositoryKeys } from './repository-query-keys.model'
import { demandPolicy, visibleResult } from '../../query/query-policy.model'
import { refreshSources } from '../../query/query-refresh.model'

function useSource<TKey extends QueryKey>(
  view: RepositoryView,
  options: { queryKey: TKey; meta?: Record<string, unknown> },
) {
  const scope = useContext(RepositoryScopeContext)
  // Preserve the named operation's tuple prefix. Only the cache consumes the appended identity.
  const scoped: QueryKey = scope
    ? [...options.queryKey, { repositoryScope: scope }]
    : options.queryKey
  return {
    ...demandPolicy,
    queryKey: scoped as TKey,
    meta: { ...options.meta, repositoryView: view, repositoryScope: scope },
  }
}

function useView<T, TError = Error, TResult = T, TKey extends QueryKey = QueryKey>(
  view: RepositoryView,
  options: UseQueryOptions<T, TError, TResult, TKey>,
) {
  return visibleResult(
    useQuery<T, TError, TResult, TKey>({ ...options, ...useSource(view, options) }),
  )
}

function usePagedView<T, TPage, TResult = InfiniteData<T, TPage>, TKey extends QueryKey = QueryKey>(
  view: RepositoryView,
  options: UseInfiniteQueryOptions<T, Error, TResult, TKey, TPage>,
) {
  return visibleResult(useInfiniteQuery({ ...options, ...useSource(view, options) }))
}

// Never replay a stale intent when the network returns under different credentials.
function useCommand<TData, TError = Error, TInput = void, TContext = unknown>(
  name: RepositoryCommand,
  options: UseMutationOptions<TData, TError, TInput, TContext>,
) {
  const scope = useContext(RepositoryScopeContext)
  return useMutation({
    ...options,
    meta: { ...options.meta, repositoryCommand: name, repositoryScope: scope },
    retry: false,
    networkMode: 'always',
    gcTime: 0,
  })
}

/** A standalone directory/profile read carries identity in its named key.
 * A repository command must target the resource that mounted the controls. */
export function useRepository() {
  const scope = useContext(RepositoryScopeContext)
  const client = useQueryClient()
  return {
    scope,
    views,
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
