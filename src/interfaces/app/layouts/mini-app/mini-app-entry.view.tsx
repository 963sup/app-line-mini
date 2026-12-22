import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { prepareLineLaunch } from '../../features/iam/launch/iam-launch.entry'
import { Suspense, lazy, useEffect } from 'react'
import type { ComponentProps, ComponentType, ReactNode } from 'react'

const MiniAppAccess = lazy(async () => ({
  default: (await import('../../features/iam/authorization/iam-authorization.entry')).MiniAppAccess,
}))

declare const __BUNDLED_CLIENT__: boolean

const MiniAppShell = lazy(() => {
  const shell = import('./mini-app-shell.layout')
  // Warm the SDK only at the authenticated destination. The scoped effect still owns
  // subscription, error reporting and retry, so slow imports never block shell rendering.
  // In Vite dev this competes with hundreds of unbundled shell requests.
  if (__BUNDLED_CLIENT__)
    void import('../../features/account/access-signal/account-access-signal.entry').catch(
      () => undefined,
    )
  return shell
})

/** Shared entry frame: presentation only, no business queries or application shell. */
function entryNotice(content: ReactNode) {
  return (
    <section className="mx-auto my-10 grid w-full max-w-md gap-5 rounded-2xl border bg-background p-6 text-sm shadow-sm sm:my-20 sm:p-8">
      <h1 className="flex items-center gap-2 text-sm font-semibold tracking-tight">
        <span aria-hidden="true" className="size-3 rounded bg-[#06c755]" />
        LINE Mini App
      </h1>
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

export type { AccountMenuLinks } from './mini-app-account-menu.view'
export type { MiniAppNavigationLinks } from './mini-app-navigation.view'
