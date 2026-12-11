import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type {
  TrafficSection,
  VersionScope,
} from '../../../../contexts/repository/contracts/client.ts'
import { run as observe } from '../../../../routes/functions/repository/traffic/observe-visit.functions'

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
        data: { subject, ownerId, repositoryId, section, requestId: request.current },
      })
        .then((result) => {
          if (result.status === 'ok') {
            void cache.invalidateQueries({
              queryKey: ['repository.source-insights', subject, ownerId, repositoryId, 'traffic'],
            })
            if (section === 'discussions')
              void cache.invalidateQueries({
                queryKey: [
                  'repository.source-insights',
                  subject,
                  ownerId,
                  repositoryId,
                  'community',
                ],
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
