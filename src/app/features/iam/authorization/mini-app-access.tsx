import * as m from '@/app/i18n/generated/messages.js'
import { openCurrentMiniApp } from '../../../../infrastructure/integrations/line/mini-app/sharing'
import { failureText } from '@/app/feedback/failure-text'
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Button } from '../../../../shadcn/components/ui/button'
import {
  acceptReferral,
  miniAppSession,
  readPlatformSession,
  resumeMiniAppLogin,
} from '../identity/mini-app-session'
import type { MiniAppAccount } from '../../../../contexts/iam/contracts/client'

const MockLogin = __FIREBASE_LOCAL__
  ? lazy(() => import('../../../../../mocks/line/mini-app/login'))
  : undefined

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
  useEffect(() => {
    let generation = 0
    let awaitingRegistration = false
    async function load(read: typeof miniAppSession) {
      const request = ++generation
      try {
        const current = await read()
        if (request !== generation) return
        awaitingRegistration = current.state === 'registration' && !current.referral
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
    const refresh = () => {
      if (initializing) return
      // Resume only the current window. Never carry a bearer link into storage or submit an invitation.
      if (
        awaitingRegistration &&
        window.location.pathname === '/notifications' &&
        /^#invite=[a-f0-9]{64}$/.test(window.location.hash)
      ) {
        awaitingRegistration = false
        void load(miniAppSession)
      } else if (knownActor.current) void load(readPlatformSession)
    }
    void load(knownActor.current ? readPlatformSession : miniAppSession).finally(() => {
      initializing = false
    })
    let stop: (() => void) | undefined
    let mounted = true
    void import('../../../../infrastructure/integrations/firebase/client/auth/auth.browser')
      .then(({ firebaseAuth }) => {
        if (!mounted) return
        let initialized = false
        stop = firebaseAuth().onAuthStateChanged((user) => {
          if (
            initialized &&
            knownActor.current !== undefined &&
            knownActor.current !== (user?.uid ?? null)
          )
            void load(readPlatformSession)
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
        {m.checking_line()}
      </p>,
    )
  if (session.state === 'registration') {
    const referral = session.referral
    if (!referral)
      return renderNotice(
        <>
          <p>{m.line_registration_required()}</p>
          <Button
            onClick={() => {
              setSession(undefined)
              retry((n) => n + 1)
            }}
          >
            {m.retry()}
          </Button>
        </>,
      )
    return renderNotice(
      <>
        <p>{m.line_referral_registration()}</p>
        <Button
          onClick={async () => {
            setSession(undefined)
            try {
              const result = await acceptReferral(referral)
              if (result.state === 'authenticated') {
                knownActor.current = result.account.id
                onIdentityChange?.()
              }
              setSession(result)
            } catch (error) {
              setSession({ state: 'error', message: failureText(error) })
            }
          }}
        >
          {m.accept_referral()}
        </Button>
      </>,
    )
  }
  if (session.state === 'error')
    return (
      <>
        {renderNotice(
          <>
            <p role="alert">{session.message}</p>
            <Button
              onClick={() => {
                if (session.recover) {
                  setSession(undefined)
                  void session.recover().catch((error: unknown) => {
                    setSession({
                      ...session,
                      message: failureText(error),
                    })
                  })
                  return
                }
                setSession(undefined)
                retry((n) => n + 1)
              }}
            >
              {session.recover ? m.sign_in_again_line() : m.retry()}
            </Button>
          </>,
        )}
        {guestContent}
      </>
    )
  return session.state === 'authenticated' ? (
    children(session.account, () => retry((n) => n + 1))
  ) : (
    <>
      {renderNotice(
        <SessionNotice
          state={session.state}
          onResume={() => {
            resumeMiniAppLogin()
            setSession(undefined)
            retry((n) => n + 1)
          }}
        />,
      )}
      {guestContent}
    </>
  )
}

function SessionNotice({
  state,
  onResume,
}: {
  state: 'login' | 'expired' | 'signed-out'
  onResume?: () => void
}) {
  if (state === 'signed-out') return <Button onClick={onResume}>{m.sign_in_again()}</Button>
  if (state === 'login' && MockLogin)
    return (
      <Suspense fallback={<p>{m.loading_login()}</p>}>
        <MockLogin />
      </Suspense>
    )
  return (
    <Button nativeButton={false} render={<a href={openCurrentMiniApp(window.location)} />}>
      {m.open_line()}
    </Button>
  )
}
