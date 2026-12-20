import * as navMsg from '@/interfaces/app/i18n/generated/messages.js'
import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Smile } from 'lucide-react'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { Badge } from '@/interfaces/shadcn/components/ui/badge'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Checkbox } from '@/interfaces/shadcn/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/interfaces/shadcn/components/ui/dialog'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import {
  activeProfileStatus,
  isProfileStatusExpiration,
  profileStatusLimit,
} from '../../../../../contexts/engagement/contracts/social-client.api.ts'
import type {
  ProfileStatus,
  ProfileStatusCommand,
  ProfileStatusExpiration,
} from '../../../../../contexts/engagement/contracts/social-client.api.ts'

const suggestions = [
  { emoji: '🌴', message: 'On vacation' },
  { emoji: '🤒', message: 'Out sick' },
  { emoji: '🏠', message: 'Working from home' },
  { emoji: '🎯', message: 'Focusing' },
]

const durations = [
  ['never', 'Never'],
  ['30-minutes', 'In 30 minutes'],
  ['1-hour', 'In 1 hour'],
  ['4-hours', 'In 4 hours'],
  ['1-day', 'In 1 day'],
  ['1-week', 'In 1 week'],
]

function useActiveStatus(status?: ProfileStatus) {
  const [, setTimerVersion] = useState(0)
  const active = activeProfileStatus(status, Date.now())
  const expiresAt = active?.expiresAt
  useEffect(() => {
    if (!expiresAt) return
    const timeout = setTimeout(
      () => setTimerVersion((version) => version + 1),
      Math.max(0, expiresAt - Date.now()),
    )
    return () => clearTimeout(timeout)
  }, [expiresAt])
  return active
}

function StatusText({ status }: { status: ProfileStatus }) {
  return (
    <>
      {status.emoji && <span>{status.emoji}</span>}
      {status.message && <span className="min-w-0 wrap-break-word">{status.message}</span>}
      {status.busy && <Badge variant="secondary">Busy</Badge>}
    </>
  )
}

export function ProfileStatusDisplay({ status }: { status?: ProfileStatus }) {
  const active = useActiveStatus(status)
  return (
    active && (
      <p className="flex flex-wrap items-center gap-2 text-sm" aria-label="Profile status">
        <StatusText status={active} />
      </p>
    )
  )
}

export function ProfileStatusEditor({
  subject,
  status,
  ready,
  organizations,
  refresh,
  initiallyOpen = false,
  showTrigger = true,
  finalFocus,
  loadError,
  retryLoad,
  onDismiss,
}: {
  subject: string
  status?: ProfileStatus
  ready: boolean
  organizations: ReadonlyArray<{ id: string; name: string }>
  refresh: () => Promise<unknown>
  initiallyOpen?: boolean
  showTrigger?: boolean
  finalFocus?: RefObject<HTMLElement | null>
  loadError?: unknown
  retryLoad?: () => void
  onDismiss?: () => void
}) {
  const active = useActiveStatus(status)
  const [open, setOpen] = useState(initiallyOpen)
  const [message, setMessage] = useState(active?.message ?? '')
  const [emoji, setEmoji] = useState(active?.emoji ?? '')
  const [busy, setBusy] = useState(active?.busy ?? false)
  const [organizationId, setOrganizationId] = useState(active?.organizationId ?? '')
  const [expiration, setExpiration] = useState<ProfileStatusExpiration>(
    active?.expiresAt ? 'keep' : 'never',
  )
  // A menu opens immediately; initialize the draft once the authoritative profile arrives.
  const wasReady = useRef(ready)
  useEffect(() => {
    if (ready && !wasReady.current) {
      setMessage(active?.message ?? '')
      setEmoji(active?.emoji ?? '')
      setBusy(active?.busy ?? false)
      setOrganizationId(active?.organizationId ?? '')
      setExpiration(active?.expiresAt ? 'keep' : 'never')
    }
    wasReady.current = ready
  }, [ready, active])
  const save = useMutation({
    mutationFn: async (command: ProfileStatusCommand) => {
      const response = await fetch('/api/user/profile', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(command),
      })
      if (!response.ok) throw response
    },
    onSuccess: async () => {
      await refresh()
      setOpen(false)
      onDismiss?.()
    },
  })
  const remaining = profileStatusLimit - Array.from(message).length
  const unavailable = Boolean(
    organizationId && !organizations.some(({ id }) => id === organizationId),
  )
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (save.isPending) return
        if (next) {
          save.reset()
          setMessage(active?.message ?? '')
          setEmoji(active?.emoji ?? '')
          setBusy(active?.busy ?? false)
          setOrganizationId(active?.organizationId ?? '')
          setExpiration(active?.expiresAt ? 'keep' : 'never')
        }
        setOpen(next)
        if (!next) onDismiss?.()
      }}
    >
      {showTrigger && (
        <DialogTrigger
          render={
            <Button
              variant="outline"
              disabled={!ready}
              aria-label={active ? 'Edit status' : navMsg.set_status()}
              className="h-auto min-h-9 w-full justify-start whitespace-normal text-left"
            />
          }
        >
          {active ? (
            <StatusText status={active} />
          ) : (
            <>
              <Smile aria-hidden="true" />
              {navMsg.set_status()}
            </>
          )}
        </DialogTrigger>
      )}
      <DialogContent finalFocus={finalFocus} className="max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit status</DialogTitle>
          <DialogDescription>Share what you’re doing and when you’re available.</DialogDescription>
        </DialogHeader>
        {!ready ? (
          loadError ? (
            <p role="alert">
              {failureText(loadError)}{' '}
              {retryLoad && (
                <Button variant="outline" onClick={retryLoad}>
                  {navMsg.retry()}
                </Button>
              )}
            </p>
          ) : (
            <p role="status">{navMsg.loading_public_summary()}</p>
          )
        ) : (
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault()
              if (!save.isPending && !unavailable && (message.trim() || emoji || busy))
                save.mutate({
                  action: 'set-status',
                  expectedSubject: subject,
                  message,
                  emoji,
                  busy,
                  organizationId: organizationId || null,
                  expiration,
                })
            }}
          >
            <fieldset disabled={save.isPending} className="grid gap-4">
              <div className="grid gap-2">
                <label htmlFor="profile-status-message" className="text-sm font-medium">
                  What's happening
                </label>
                <div className="flex items-center gap-2">
                  <NativeSelect
                    aria-label="Status emoji"
                    value={emoji}
                    onChange={(event) => setEmoji(event.target.value)}
                  >
                    <NativeSelectOption value="">☺</NativeSelectOption>
                    {Array.from(
                      new Set([
                        ...(emoji ? [emoji] : []),
                        '🙂',
                        '💬',
                        ...suggestions.map((item) => item.emoji),
                      ]),
                    ).map((option) => (
                      <NativeSelectOption key={option} value={option}>
                        {option}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                  <Input
                    id="profile-status-message"
                    className="min-w-0"
                    aria-describedby="profile-status-remaining"
                    value={message}
                    onChange={(event) =>
                      setMessage(
                        Array.from(event.target.value).slice(0, profileStatusLimit).join(''),
                      )
                    }
                  />
                </div>
                <p id="profile-status-remaining" className="text-xs text-muted-foreground">
                  {remaining} characters remaining
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {suggestions.map((suggestion) => (
                    <Button
                      key={suggestion.emoji}
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => {
                        setEmoji(suggestion.emoji)
                        setMessage(suggestion.message)
                      }}
                    >
                      {suggestion.emoji} {suggestion.message}
                    </Button>
                  ))}
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={busy} onCheckedChange={(checked) => setBusy(checked === true)} />
                Busy
              </label>
              <label className="grid gap-1.5 text-sm font-medium">
                Expiration
                <NativeSelect
                  className="w-full"
                  value={expiration}
                  onChange={(event) => {
                    if (isProfileStatusExpiration(event.target.value))
                      setExpiration(event.target.value)
                  }}
                >
                  {active?.expiresAt && (
                    <NativeSelectOption value="keep">Keep current expiration</NativeSelectOption>
                  )}
                  {durations.map(([value, label]) => (
                    <NativeSelectOption key={value} value={value}>
                      {label}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </label>
              <label className="grid gap-1.5 text-sm font-medium">
                Visible to
                <NativeSelect
                  className="w-full"
                  value={organizationId}
                  onChange={(event) => setOrganizationId(event.target.value)}
                >
                  <NativeSelectOption value="">Everyone</NativeSelectOption>
                  {unavailable && (
                    <NativeSelectOption value={organizationId} disabled>
                      Organization unavailable
                    </NativeSelectOption>
                  )}
                  {organizations.map(({ id, name }) => (
                    <NativeSelectOption key={id} value={id}>
                      {name}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </label>
            </fieldset>
            {save.isError && <p role="alert">{failureText(save.error)}</p>}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={save.isPending || !active}
                onClick={() => save.mutate({ action: 'clear-status', expectedSubject: subject })}
              >
                Clear status
              </Button>
              <Button
                type="submit"
                disabled={
                  save.isPending ||
                  unavailable ||
                  (!message.trim() && !emoji && !busy) ||
                  (expiration === 'keep' && !active)
                }
              >
                {navMsg.set_status()}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
