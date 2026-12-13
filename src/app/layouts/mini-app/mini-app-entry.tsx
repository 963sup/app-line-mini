import * as m from '@/app/i18n/generated/messages.js'
import { lazy, Suspense, type ComponentProps, type ComponentType, type ReactNode } from 'react'

const MiniAppAccess = lazy(async () => ({
  default: (await import('../../features/iam/authorization')).MiniAppAccess,
}))

const MiniAppShell = lazy(() => import('./mini-app-shell'))

/** Shared entry frame: presentation only, no business queries or application shell. */
function entryNotice(content: ReactNode) {
  return (
    <section className="grid gap-4 text-sm">
      <h1 className="text-xl font-semibold tracking-tight">LINE Mini App</h1>
      {content}
    </section>
  )
}

/** Reuse the same lightweight feedback during authentication and destination resolution. */
export function MiniAppEntryPending() {
  return entryNotice(
    <p role="status" className="text-muted-foreground">
      {m.checking_line()}
    </p>,
  )
}

/** Keep the IAM session mounted across navigation; the route gate controls when the shell may mount. */
export function MiniAppEntry({
  onIdentityChange,
  children,
  destination: Destination,
  ...selection
}: Omit<ComponentProps<typeof MiniAppShell>, 'account' | 'refreshSession'> & {
  onIdentityChange: () => void
  destination: ComponentType<{ children: ReactNode }>
}) {
  return (
    <Suspense fallback={<MiniAppEntryPending />}>
      <MiniAppAccess
        onIdentityChange={onIdentityChange}
        guestContent={children}
        renderNotice={entryNotice}
      >
        {(account, refreshSession) => (
          <Destination key={account.id}>
            <Suspense fallback={<MiniAppEntryPending />}>
              <MiniAppShell account={account} refreshSession={refreshSession} {...selection}>
                {children}
              </MiniAppShell>
            </Suspense>
          </Destination>
        )}
      </MiniAppAccess>
    </Suspense>
  )
}

export type { AccountMenuLinks } from './account-menu'
export type { MiniAppNavigationLinks } from './mini-app-navigation'
