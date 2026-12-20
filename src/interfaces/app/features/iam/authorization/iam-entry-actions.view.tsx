import { startLineLogin } from '../../../../../infrastructure/integrations/line/mini-app/line-initialize.protocol'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { openCurrentMiniApp } from '../../../../../infrastructure/integrations/line/mini-app/line-sharing.protocol'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { useEffect, useRef, useState } from 'react'

import { Button, buttonVariants } from '../../../../shadcn/components/ui/button'
import { acceptReferral, resumeMiniAppLogin } from '../identity/iam-mini-app-session.model'

import type { miniAppSession } from '../identity/iam-mini-app-session.model'

type Session =
  | Awaited<ReturnType<typeof miniAppSession>>
  | { state: 'error'; message: string; recover?: () => Promise<void> }
export function EntryActions({
  session,
  onRetry,
  onResult,
}: {
  session: Exclude<Session, { state: 'authenticated' }>
  onRetry: () => void
  onResult: (result: Session) => void
}) {
  const [check, setCheck] = useState<typeof session>()
  const [busy, setBusy] = useState(false)
  const awaitingChat = useRef(false)
  useEffect(() => {
    const refresh = () => {
      if (!awaitingChat.current || document.visibilityState !== 'visible') return
      awaitingChat.current = false
      setCheck(session)
      onRetry()
    }
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [onRetry, session])
  if (session.state === 'registration') {
    const referral = session.referral
    if (!referral)
      return (
        <div className="grid gap-5">
          <div className="grid gap-2">
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              {m.line_verified()}
            </p>
            <h2 className="text-2xl font-semibold tracking-tight">
              {m.line_registration_required()}
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              {session.chatUrl ? m.line_chat_steps() : m.line_chat_manual()}
            </p>
          </div>
          <ol className="grid gap-3 rounded-xl bg-muted/60 p-4">
            {[m.line_chat_name(), m.line_chat_username()].map((label, index) => (
              <li key={label} className="flex items-center gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-background text-xs font-semibold">
                  {index + 1}
                </span>
                {label}
              </li>
            ))}
          </ol>
          <div className="grid gap-2">
            {session.chatUrl && (
              <a
                className={buttonVariants({
                  size: 'lg',
                  className: 'h-11 bg-[#087f46] text-white hover:bg-[#06693a]',
                })}
                href={session.chatUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  awaitingChat.current = true
                  setCheck(undefined)
                }}
              >
                {m.line_chat_open()}
              </a>
            )}
            <Button
              disabled={check === session}
              variant={session.chatUrl ? 'outline' : 'default'}
              className="h-11"
              onClick={() => {
                awaitingChat.current = false
                setCheck(session)
                onRetry()
              }}
            >
              {check === session ? m.checking_line() : m.line_chat_done()}
            </Button>
            {check && check !== session && (
              <p role="status" className="text-muted-foreground">
                {m.line_chat_wait()}
              </p>
            )}
          </div>
        </div>
      )

    return (
      <>
        <p>{m.line_referral_registration()}</p>
        <Button
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            try {
              onResult(await acceptReferral(referral))
            } catch (error) {
              onResult({ state: 'error', message: failureText(error) })
            } finally {
              setBusy(false)
            }
          }}
        >
          {m.accept_referral()}
        </Button>
      </>
    )
  }
  if (session.state === 'error')
    return (
      <>
        <p role="alert">{session.message}</p>
        <Button
          disabled={busy}
          onClick={() => {
            if (!session.recover) {
              onRetry()
              return
            }
            setBusy(true)
            void session.recover().catch((error: unknown) => {
              setBusy(false)
              onResult({ ...session, message: failureText(error) })
            })
          }}
        >
          {session.recover ? m.sign_in_again_line() : m.retry()}
        </Button>
      </>
    )
  return (
    <SessionNotice
      state={session.state}
      onResume={() => {
        resumeMiniAppLogin()
        onRetry()
      }}
    />
  )
}

function SessionNotice({
  state,
  onResume,
}: {
  state: 'login' | 'expired' | 'signed-out'
  onResume?: () => void
}) {
  const [failed, setFailed] = useState(false)
  const [starting, setStarting] = useState(false)
  if (state === 'signed-out') return <Button onClick={onResume}>{m.sign_in_again()}</Button>
  if (state === 'login')
    return (
      <div className="grid gap-4">
        <h2 className="text-2xl font-semibold tracking-tight">{m.line_welcome()}</h2>
        <p className="text-muted-foreground leading-relaxed">{m.line_intro()}</p>
        <Button
          className="mt-1 h-11 bg-[#087f46] text-white hover:bg-[#06693a]"
          disabled={starting}
          onClick={() => {
            setStarting(true)
            void startLineLogin()
              .then((loggedIn) => {
                if (loggedIn) onResume?.()
              })
              .catch(() => setFailed(true))
              .finally(() => setStarting(false))
          }}
        >
          {starting ? m.checking_line() : m.line_continue()}
        </Button>
        {failed && (
          <a role="alert" className="underline" href={openCurrentMiniApp(window.location)}>
            {m.open_line()}
          </a>
        )}
      </div>
    )
  return (
    <Button nativeButton={false} render={<a href={openCurrentMiniApp(window.location)} />}>
      {m.open_line()}
    </Button>
  )
}
