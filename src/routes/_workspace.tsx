import {
  createFileRoute,
  Outlet,
  redirect,
  retainSearchParams,
  useRouter,
} from '@tanstack/react-router'
import { lazy, Suspense, useCallback } from 'react'
import { workspaceSelection } from '../contexts/account/contracts/index'
import { MiniAppAccess } from '../contexts/iam/ui'

const WorkspaceShell = lazy(() => import('./_workspace/-workspace-shell'))

export const Route = createFileRoute('/_workspace')({
  validateSearch: (raw): { workspace?: string; team?: string } => {
    const { workspace, team } = workspaceSelection(raw)
    return { workspace, team }
  },
  search: { middlewares: [retainSearchParams(['workspace', 'team'])] },
  beforeLoad: ({ location, search }) => {
    const params = new URLSearchParams(location.searchStr)
    let changed = false
    for (const key of ['workspace', 'team'] as const) {
      if (params.has(key) && search[key] === undefined) {
        params.delete(key)
        changed = true
      }
    }
    if (changed) {
      const query = params.toString()
      throw redirect({
        href:
          location.pathname +
          (query ? '?' + query : '') +
          (location.hash ? '#' + location.hash : ''),
        replace: true,
      })
    }
  },
  component: Workspace,
})

function Workspace() {
  const router = useRouter()
  const refresh = useCallback(() => {
    void router.invalidate()
  }, [router])
  return (
    <MiniAppAccess onIdentityChange={refresh} guestContent={<Outlet />}>
      {(account, refreshSession) => (
        <Suspense fallback={<p>載入工作區中…</p>}>
          <WorkspaceShell key={account.id} account={account} refreshSession={refreshSession} />
        </Suspense>
      )}
    </MiniAppAccess>
  )
}
