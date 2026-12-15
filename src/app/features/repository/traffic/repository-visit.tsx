import { repositoryKeys } from '../query-keys'
import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type {
  TrafficSection,
  VersionScope,
} from '../../../../contexts/repository/contracts/client.ts'
import { run as observe } from '../../../../routes/functions/repository/traffic/observe-visit.functions'

// Attribute the document referrer once, only on its landing route. Never transmit a URL.
let observedDocument = false
function visitSource() {
  if (observedDocument) return 'internal'
  observedDocument = true
  const navigation = performance.getEntriesByType('navigation').at(0)
  if (!navigation) return 'unknown'
  if (new URL(navigation.name).pathname !== location.pathname) return 'internal'
  if (!document.referrer) return 'unknown'
  try {
    const ref = new URL(document.referrer)
    if (ref.origin === location.origin) return 'internal'
    if (!['https:', 'http:'].includes(ref.protocol)) return 'unknown'
    const matches = (domain: string) =>
      ref.hostname === domain || ref.hostname.endsWith('.' + domain)
    if (matches('github.com')) return 'github'
    if (matches('line.me') || matches('line-apps.com')) return 'line'
    return 'external'
  } catch {
    return 'unknown'
  }
}

/** Records only mounted, visible, authorized repository navigation. Preloads never write. */
export function RepositoryVisit({
  scope,
  section,
}: {
  scope: VersionScope
  section: TrafficSection
}) {
  const request = useRef<string | undefined>(undefined)
  const cache = useQueryClient()
  const { subject, ownerId, repositoryId } = scope
  useEffect(() => {
    let sent = false
    function record() {
      if (sent || document.visibilityState !== 'visible') return
      sent = true
      request.current ??= crypto.randomUUID()
      void observe({
        data: {
          subject,
          ownerId,
          repositoryId,
          section,
          source: visitSource(),
          requestId: request.current,
        },
      })
        .then((result) => {
          if (result.status === 'ok') {
            void cache.invalidateQueries({
              refetchType: 'none',
              queryKey: repositoryKeys.insight(subject, ownerId, repositoryId, 'traffic'),
            })
            // Any visit can turn an unobserved day into a measured zero for discussions.
            void cache.invalidateQueries({
              refetchType: 'none',
              queryKey: repositoryKeys.insight(subject, ownerId, repositoryId, 'community'),
            })
          }
        })
        .catch(() => {})
    }
    // Let primary content load before measuring; transient navigation and preloads do not count.
    let timer: ReturnType<typeof setTimeout> | undefined
    function schedule() {
      clearTimeout(timer)
      if (document.visibilityState === 'visible' && !sent) timer = setTimeout(record, 500)
    }
    schedule()
    document.addEventListener('visibilitychange', schedule)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', schedule)
    }
  }, [subject, ownerId, repositoryId, section, cache])
  return null
}
