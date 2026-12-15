import type { listen as ImportedListen } from './listen'
import { useEffect, useEffectEvent } from 'react'
import { hashKey, useQueryClient } from '@tanstack/react-query'
import type { QueryKey } from '@tanstack/react-query'
import { subscribe } from './registry.ts'
import type { Source } from './registry.ts'

export function useSourceUpdates(
  subject: string,
  sources: Array<Source>,
  key: QueryKey | undefined,
  readStartedAt?: number,
) {
  const client = useQueryClient()
  const hash = key && hashKey(key)
  const scope = hashKey(sources)
  const attach = useEffectEvent((listen: typeof ImportedListen) => {
    if (!key || !hash) return
    const subscriptions = sources.map((source) =>
      subscribe(client, { ...source, subject }, key, hash, listen, readStartedAt),
    )
    return () => subscriptions.forEach((stop) => stop())
  })
  useEffect(() => {
    if (!hash || scope === '[]') return
    let live = true
    let stop: (() => void) | undefined
    void import('./listen').then(({ listen }) => {
      if (live) stop = attach(listen)
    })
    return () => {
      live = false
      stop?.()
    }
  }, [client, subject, scope, hash])
}

export function useCollaborationUpdates(subject: string, id: string, key: QueryKey | undefined) {
  useSourceUpdates(subject, [{ channel: 'collaboration', id }], key)
}
export type { Source } from './registry.ts'
export { retryDeniedSources } from './registry.ts'
