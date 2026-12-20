import { matchQuery, partialMatchKey } from '@tanstack/react-query'
import type { Query, QueryClient, QueryFilters, QueryKey } from '@tanstack/react-query'

const pending = new WeakMap<Query, Promise<void>>()

/** Capture matching entries once. Coalesce until dispatch, then let a later batch
 * supersede even an unfinished first read. Never touch a replacement after revocation. */
export async function refreshMatching(client: QueryClient, filters: QueryFilters) {
  const queries = client.getQueryCache().findAll(filters)
  await Promise.all(
    queries.map((query) => {
      const existing = pending.get(query)
      if (existing) return existing
      const job = Promise.resolve().then(async () => {
        pending.delete(query)
        if (query.state.fetchStatus !== 'idle') await query.cancel({ revert: true })
        await client.invalidateQueries({ predicate: (entry) => entry === query })
      })
      pending.set(query, job)
      return job
    }),
  )
}

/** Refresh only the exact keys, using each query's own hashing policy. */
export function refreshSources(client: QueryClient, keys: ReadonlyArray<QueryKey>) {
  return refreshMatching(client, {
    predicate: (query) => keys.some((queryKey) => matchQuery({ queryKey, exact: true }, query)),
  })
}

/** Select every projection under the requested prefixes, including scoped keys. */
export function refreshFamilies(client: QueryClient, prefixes: ReadonlyArray<QueryKey>) {
  return refreshMatching(client, {
    predicate: ({ queryKey }) => prefixes.some((prefix) => partialMatchKey(queryKey, prefix)),
  })
}
