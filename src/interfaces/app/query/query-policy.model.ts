import { partialMatchKey, useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query'
import type {
  InfiniteData,
  QueryFilters,
  QueryKey,
  UseInfiniteQueryOptions,
  UseMutationOptions,
  UseQueryOptions,
} from '@tanstack/react-query'

/** Shared viewer-wide projections affected by source access and ownership changes.
 * The caller supplies the additional Account policy and explicit local prefixes. */
export function viewerQueries(
  subject: string,
  matchesAccount: (operation: string) => boolean,
  prefixes: ReadonlyArray<QueryKey> = [],
) {
  return {
    predicate: ({ queryKey }) => {
      const [operation, actor] = queryKey
      return (
        typeof operation === 'string' &&
        (actor && typeof actor === 'object' && 'subject' in actor ? actor.subject : actor) ===
          subject &&
        (/^(repository|workforce|project|finance|resource|points|content|conversation|interaction|line|notification)\./.test(
          operation,
        ) ||
          matchesAccount(operation) ||
          prefixes.some((prefix) => partialMatchKey(queryKey, prefix)))
      )
    },
  } satisfies QueryFilters
}

type Demand = {
  observers: ReadonlyArray<{ getCurrentResult: () => { isEnabled: boolean } }>
  state: { isInvalidated: boolean }
}

/** The joining observer is already attached. Passive observers cannot keep
 * a previous read current when the first active reader returns. */
export const demandPolicy = {
  staleTime: 0,
  gcTime: 0,
  retry: false,
  refetchOnMount: (query: Demand) =>
    query.state.isInvalidated ||
    query.observers.filter((reader) => reader.getCurrentResult().isEnabled).length <= 1,
  refetchOnWindowFocus: 'always',
  refetchOnReconnect: 'always',
  refetchInterval: false,
  placeholderData: undefined,
} as const

type Visible<T> = T extends { isError: true } ? Omit<T, 'data'> & { data: undefined } : T

/** A failed background read may retain a previous data payload in Query.
 * Do not disclose it to views or reuse the old permission flags. */
export function visibleResult<T extends { isError: boolean; data: unknown }>(
  result: T,
): Visible<T> {
  return (result.isError ? { ...result, data: undefined } : result) as Visible<T>
}

export function scopedOperations<TView extends string, TCommand extends string>(
  useScope: () => unknown,
) {
  function useSource<TKey extends QueryKey>(
    view: TView,
    options: { queryKey: TKey; meta?: Record<string, unknown> },
  ) {
    const scope = useScope()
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
    view: TView,
    options: UseQueryOptions<T, TError, TResult, TKey>,
  ) {
    return visibleResult(
      useQuery<T, TError, TResult, TKey>({ ...options, ...useSource(view, options) }),
    )
  }

  function usePagedView<
    T,
    TPage,
    TResult = InfiniteData<T, TPage>,
    TKey extends QueryKey = QueryKey,
  >(view: TView, options: UseInfiniteQueryOptions<T, Error, TResult, TKey, TPage>) {
    return visibleResult(useInfiniteQuery({ ...options, ...useSource(view, options) }))
  }

  // Never replay a stale intent when the network returns under different credentials.
  function useCommand<TData, TError = Error, TInput = void, TContext = unknown>(
    name: TCommand,
    options: UseMutationOptions<TData, TError, TInput, TContext>,
  ) {
    const scope = useScope()
    return useMutation({
      ...options,
      meta: { ...options.meta, repositoryCommand: name, repositoryScope: scope },
      retry: false,
      networkMode: 'always',
      gcTime: 0,
    })
  }

  return { useView, usePagedView, useCommand }
}
