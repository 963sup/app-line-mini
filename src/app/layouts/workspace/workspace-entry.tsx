import { lazy, Suspense, type ComponentProps } from 'react'

const MiniAppAccess = lazy(async () => ({
  default: (await import('../../features/iam/authorization')).MiniAppAccess,
}))

const MiniAppShell = lazy(() => import('./workspace-shell'))

export function WorkspaceEntry({
  onIdentityChange,
  children,
  ...selection
}: Omit<ComponentProps<typeof MiniAppShell>, 'account' | 'refreshSession'> & {
  onIdentityChange: () => void
}) {
  return (
    <Suspense fallback={<p>正在確認 LINE 登入狀態…</p>}>
      <MiniAppAccess onIdentityChange={onIdentityChange} guestContent={children}>
        {(account, refreshSession) => (
          <Suspense fallback={<p>載入中…</p>}>
            <MiniAppShell
              key={account.id}
              account={account}
              refreshSession={refreshSession}
              {...selection}
            >
              {children}
            </MiniAppShell>
          </Suspense>
        )}
      </MiniAppAccess>
    </Suspense>
  )
}

export type { AccountMenuLinks } from './account-menu'
export type { WorkspaceNavigationLinks } from './workspace-navigation'
