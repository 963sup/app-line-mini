import * as m from '@/app/i18n/generated/messages.js'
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
    <Suspense fallback={<p>{m.checking_line()}</p>}>
      <MiniAppAccess onIdentityChange={onIdentityChange} guestContent={children}>
        {(account, refreshSession) => (
          <Suspense fallback={<p>{m.loading()}</p>}>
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
