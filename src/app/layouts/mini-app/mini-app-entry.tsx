import * as m from '@/app/i18n/generated/messages.js'
import { prepareLineLaunch } from '../../features/iam/launch'
import { Suspense, lazy, useEffect } from 'react'
import type { ComponentProps, ComponentType, ReactNode } from 'react'

const MiniAppAccess = lazy(async () => ({
  default: (await import('../../features/iam/authorization')).MiniAppAccess,
}))

declare const __BUNDLED_CLIENT__: boolean

const MiniAppShell = lazy(() => {
  const shell = import('./mini-app-shell')
  // Warm the SDK only at the authenticated destination. The scoped effect still owns
  // subscription, error reporting and retry, so slow imports never block shell rendering.
  // In Vite dev this competes with hundreds of unbundled shell requests.
  if (__BUNDLED_CLIENT__) void import('../../features/account/access-signal').catch(() => undefined)
  return shell
})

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

// Only the initial lazy boundary can start LIFF. Destination and shell fallbacks are presentation only.
function AccessPending() {
  useEffect(prepareLineLaunch, [])
  return <MiniAppEntryPending />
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
    <Suspense fallback={<AccessPending />}>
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
