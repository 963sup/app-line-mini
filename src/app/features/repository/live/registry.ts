import type { QueryClient, QueryKey } from '@tanstack/react-query'
import type { ChangeRequest } from '../../../../contexts/repository/contracts/client.ts'

export type Source = Pick<ChangeRequest, 'channel' | 'id'>
export type Listen = (
  source: Source & { subject: string },
  emit: (revision: string | null) => void,
) => () => void
type Stream = {
  retry?: (subject: string) => void
  stop: () => void
  readers: Set<(revision: string | null, first: boolean) => void>
}
const streams = new WeakMap<QueryClient, Map<string, Stream>>()
type Batch = { readers: Set<() => boolean>; reset: boolean }
const pending = new WeakMap<QueryClient, Map<string, Batch>>()

/** One refresh per exact query, even if multiple channels changed in one commit.
 * A local mutation may start its own refresh after the signal. In that case
 * let that request finish instead of cancelling it and reading again. */
function schedule(
  client: QueryClient,
  key: QueryKey,
  hash: string,
  active: () => boolean,
  reset: boolean,
) {
  const queue = pending.get(client) ?? new Map<string, Batch>()
  pending.set(client, queue)
  const batch = queue.get(hash)
  if (batch) {
    batch.readers.add(active)
    batch.reset ||= reset
    return
  }
  const job = { readers: new Set([active]), reset }
  queue.set(hash, job)
  const cache = client.getQueryCache()
  const unsubscribe = cache.subscribe((event) => {
    if (
      event.type === 'updated' &&
      event.action.type === 'fetch' &&
      event.query.queryHash === hash &&
      !job.reset
    ) {
      job.readers.clear()
    }
  })
  setTimeout(() => {
    unsubscribe()
    queue.delete(hash)
    if (![...job.readers].some((check) => check())) return
    const filters = { queryKey: key, exact: true }
    if (!cache.find(filters)?.isActive()) return
    if (job.reset) {
      void client.resetQueries(filters)
      return
    }
    void client.cancelQueries(filters)
    void client.invalidateQueries(filters)
  }, 80)
}

/** A denied listener is terminal. Only a fresh access signal can restart it. */
export function retryDeniedSources(client: QueryClient, subject: string) {
  for (const stream of streams.get(client)?.values() ?? []) stream.retry?.(subject)
}

export function subscribe(
  client: QueryClient,
  source: Source & { subject: string },
  queryKey: QueryKey,
  hash: string,
  listen: Listen,
  readStartedAt?: number,
) {
  const pool = streams.get(client) ?? new Map<string, Stream>()
  streams.set(client, pool)
  const id = JSON.stringify([source.subject, source.channel, source.id])
  const shared = pool.get(id)
  const stream: Stream = shared ?? { stop: () => {}, readers: new Set() }
  let live = true
  const active = () => live
  function reader(revision: string | null, first: boolean) {
    // The global page supplies a server-side lower bound for the entire scan.
    // Never use the browser clock or completion time to discard a racing write.
    if (
      first &&
      revision &&
      readStartedAt !== undefined &&
      Number(revision.split('.')[0]) + 1 < readStartedAt / 1000
    )
      return
    schedule(client, queryKey, hash, active, revision === null)
  }
  stream.readers.add(reader)
  if (!shared) {
    pool.set(id, stream)
    let last: string | undefined
    function start() {
      stream.stop = listen(source, (revision) => {
        if (revision === null)
          stream.retry = (actor) => {
            if (actor !== source.subject) return
            stream.retry = undefined
            stream.stop()
            start()
          }
        if (revision === last) return
        const first = last === undefined
        last = revision ?? undefined
        if (first && !revision) return
        for (const read of stream.readers) read(revision, first)
      })
    }
    start()
  }
  return () => {
    live = false
    if (stream.readers.delete(reader) && !stream.readers.size) {
      pool.delete(id)
      stream.stop()
    }
  }
}
