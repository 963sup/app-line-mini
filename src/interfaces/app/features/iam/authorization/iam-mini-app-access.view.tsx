import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { isTelegramLaunch, notifyEntryReady, signedOut } from '../launch/iam-launch.entry'
import { miniAppSession, readPlatformSession } from '../identity/iam-mini-app-session.model'
import type { MiniAppAccount } from '../../../../../contexts/governance/contracts/iam-client.api'

const MockLogin = __FIREBASE_LOCAL__
  ? lazy(() => import('../../../../../../mocks/line/mini-app/line-login.mock'))
  : undefined

const EntryActions = lazy(async () => ({
  default: (await import('./iam-entry-actions.view')).EntryActions,
}))

export function MiniAppAccess({
  children,
  guestContent,
  renderNotice = (content) => content,
  onIdentityChange,
}: {
  children: (account: MiniAppAccount, refreshSession: () => void) => ReactNode
  onIdentityChange?: () => void
  guestContent?: ReactNode
  renderNotice?: (content: ReactNode) => ReactNode
}) {
  const [session, setSession] = useState<
    | Awaited<ReturnType<typeof miniAppSession>>
    | { state: 'error'; message: string; recover?: () => Promise<void> }
  >()
  const [attempt, retry] = useState(0)
  const knownActor = useRef<string | null | undefined>(undefined)
  useEffect(notifyEntryReady, [])
  useEffect(() => {
    let generation = 0
    async function loadMiniAppSession(read: typeof miniAppSession) {
      const request = ++generation
      try {
        const current = await read()
        if (request !== generation) return
        const actor = current.state === 'authenticated' ? current.account.id : null
        const changed = actor !== knownActor.current
        knownActor.current = actor
        setSession(current)
        if (changed) onIdentityChange?.()
      } catch (error) {
        if (request === generation)
          setSession({
            state: 'error',
            message: failureText(error),
          })
      }
    }
    let initializing = true
    let refreshing = false
    const refresh = () => {
      if (initializing || refreshing || !knownActor.current) return
      refreshing = true
      void loadMiniAppSession(readPlatformSession).finally(() => {
        refreshing = false
      })
    }
    void loadMiniAppSession(knownActor.current ? readPlatformSession : miniAppSession).finally(
      () => {
        initializing = false
      },
    )
    let stop: (() => void) | undefined
    let mounted = true
    void import('../../../../../infrastructure/integrations/firebase/client/auth/firebase-auth.browser')
      .then(({ firebaseAuth }) => {
        if (!mounted) return
        let initialized = false
        stop = firebaseAuth().onAuthStateChanged((user) => {
          if (
            initialized &&
            knownActor.current !== undefined &&
            knownActor.current !== (user?.uid ?? null)
          ) {
            if (!user && knownActor.current) sessionStorage.setItem(signedOut, 'true')
            setSession(undefined)
            void loadMiniAppSession(readPlatformSession)
          }
          initialized = true
        })
      })
      .catch((error: unknown) => {
        if (mounted) {
          ++generation
          setSession({ state: 'error', message: failureText(error) })
        }
      })
    window.addEventListener('focus', refresh)
    return () => {
      mounted = false
      stop?.()
      window.removeEventListener('focus', refresh)
      generation++
    }
  }, [attempt, onIdentityChange])
  if (!session)
    return renderNotice(
      <p role="status" className="text-muted-foreground">
        {m.loading()}
        <span
          aria-hidden="true"
          className="mt-4 block h-3 w-2/3 rounded bg-muted motion-safe:animate-pulse"
        />
        <span
          aria-hidden="true"
          className="mt-3 block h-3 rounded bg-muted motion-safe:animate-pulse"
        />
      </p>,
    )
  if (session.state === 'authenticated') return children(session.account, () => retry((n) => n + 1))
  if (isTelegramLaunch() && session.state !== 'error')
    return renderNotice(<p role="status">{m.telegram_platform_login()}</p>)
  return (
    <>
      {renderNotice(
        <Suspense fallback={<p role="status">{m.loading()}</p>}>
          {session.state === 'login' && MockLogin ? (
            <MockLogin />
          ) : (
            <EntryActions
              session={session}
              onRetry={() => retry((n) => n + 1)}
              onResult={(result) => {
                if (result.state === 'authenticated') {
                  knownActor.current = result.account.id
                  onIdentityChange?.()
                }
                setSession(result)
              }}
            />
          )}
        </Suspense>,
      )}
      {session.state !== 'registration' && guestContent}
    </>
  )
}
