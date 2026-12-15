import type { QueryClient, QueryKey } from '@tanstack/react-query'

/** Collect concrete cache entries before dispatch. A later batch supersedes even
 * a pending initial fetch. A replaced query (sign-out/revocation) stays untouched. */
export function refreshSources(client: QueryClient, keys: ReadonlyArray<QueryKey>) {
  const cache = client.getQueryCache()
  const jobs: Array<Promise<void>> = []
  for (const queryKey of keys) {
    const query = cache.find({ queryKey })
    if (query) {
      let job = pending.get(query)
      if (!job) {
        job = Promise.resolve().then(async () => {
          pending.delete(query)
          const filters = { queryKey: query.queryKey, exact: true }
          // Cancel the captured Query, never a new generation with the same key.
          if (query.state.fetchStatus !== 'idle') await query.cancel({ revert: true })
          if (cache.find(filters) === query) await client.invalidateQueries(filters)
        })
        pending.set(query, job)
      }
      jobs.push(job)
    }
  }
  return Promise.all(jobs).then(() => undefined)
}
const pending = new WeakMap<object, Promise<void>>()

/** Only commands which affect a whole family expand prefixes. Dispatch is always exact. */
export function refreshFamilies(client: QueryClient, prefixes: ReadonlyArray<QueryKey>) {
  return refreshSources(
    client,
    prefixes.flatMap((queryKey) =>
      client
        .getQueryCache()
        .findAll({ queryKey })
        .map((query) => query.queryKey),
    ),
  )
}
