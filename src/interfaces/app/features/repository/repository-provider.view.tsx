import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { RefreshCw } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { refreshMatching } from '../../query/query-refresh.model'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { formatDateTime } from '@/interfaces/app/i18n/i18n-formatting.model'
import { RepositoryScopeContext } from '../../query/query-repository-scope.model'
import type { RepositoryScope } from '../../query/query-repository-scope.model'
import { useRepository } from './repository-use-repository.model'

/** Unmount drafts, pending selections and observers together when the resource changes. */
export function RepositoryProvider({
  authorizedAt,
  revalidate,
  scope,
  children,
}: {
  authorizedAt: number
  revalidate: () => void
  scope: RepositoryScope
  children: ReactNode
}) {
  // One expiry timer only. A quiet page may stop displaying data, never start polling.
  const [expired, setExpired] = useState<number>()
  useEffect(() => {
    const timer = setTimeout(
      () => setExpired(authorizedAt),
      Math.max(0, authorizedAt + 15 * 60_000 - Date.now()),
    )
    return () => clearTimeout(timer)
  }, [authorizedAt])
  if (expired === authorizedAt)
    return (
      <div role="status">
        <p>{m.repository_recheck_access()}</p>
        <Button type="button" onClick={revalidate}>
          {m.refresh_catalog()}
        </Button>
      </div>
    )
  return (
    <RepositoryScopeContext.Provider key={JSON.stringify(scope)} value={scope}>
      {children}
    </RepositoryScopeContext.Provider>
  )
}

export function RepositoryRefresh({ directoryReadAt }: { directoryReadAt: number }) {
  const { scope, refresh, sources } = useRepository()
  const client = useQueryClient()
  const [busy, setBusy] = useState(false)
  if (!scope) return null
  const { subject, ownerId, repositoryId } = scope
  function refreshRepositoryQueries() {
    setBusy(true)
    void Promise.all([
      refresh(sources.list(subject, ownerId, undefined, repositoryId)),
      refreshMatching(client, {
        type: 'active',
        predicate: (q) => JSON.stringify(q.meta?.repositoryScope) === JSON.stringify(scope),
      }),
    ]).finally(() => setBusy(false))
  }
  return (
    <Button
      type="button"
      size="icon-sm"
      variant="ghost"
      aria-label={m.refresh_catalog()}
      title={m.repository_read_time({ date: formatDateTime(directoryReadAt) })}
      disabled={busy}
      onClick={refreshRepositoryQueries}
    >
      <RefreshCw className={busy ? 'animate-spin' : ''} />
    </Button>
  )
}
