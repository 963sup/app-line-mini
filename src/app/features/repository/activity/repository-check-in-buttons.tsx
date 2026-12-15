import { refreshFamilies } from '../sync'
import { useRepository } from '../use-repository'
import { activityListOptions } from '../sources/activity'
import * as m from '@/app/i18n/generated/messages.js'
import { useQueryClient } from '@tanstack/react-query'
import { formatDateTime } from '@/app/i18n/formatting'
import { LogIn, LogOut } from 'lucide-react'
import { contract } from '../../../../contexts/repository/contracts/operations/activity/repository-activity.contract'
import { useId, useState } from 'react'
import type { ReactNode } from 'react'
import type {
  ActivityInput,
  ActivityLocation,
} from '../../../../contexts/repository/contracts/client'
import { repositoryActivity } from '../../../../routes/functions/activity/repository-activity.functions'
import { Button } from '../../../../shadcn/components/ui/button'
import { failureText } from '@/app/feedback/failure-text'
import { repositoryKeys } from '../query-keys'

type Command = Extract<ActivityInput, { action: 'check-in' | 'check-out' }>

function captureLocation(): Promise<ActivityLocation | null> {
  if (!('geolocation' in navigator)) return Promise.resolve(null)
  return new Promise((resolve) =>
    navigator.geolocation.getCurrentPosition(
      ({ coords: { latitude, longitude, accuracy }, timestamp }) =>
        resolve({ latitude, longitude, accuracy, capturedAt: Math.trunc(timestamp) }),
      () => resolve(null),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 5000 },
    ),
  )
}

type CheckInScope = {
  ownerId: string
  repositoryId: string
  subject: string
  renderCheckout?: (id: string) => ReactNode
  archived: boolean
}

/** Reset pending location and retry state when the viewer or repository changes. */
export function RepositoryCheckInButtons(props: CheckInScope) {
  return (
    <AuthorizedCheckIn
      key={JSON.stringify([props.subject, props.ownerId, props.repositoryId])}
      {...props}
    />
  )
}

function AuthorizedCheckIn({
  ownerId,
  repositoryId,
  subject,
  archived,
  renderCheckout,
}: CheckInScope) {
  const client = useQueryClient()
  const locationNotice = useId()
  const [retry, setRetry] = useState<Command>()
  const query = useRepository().useView(
    'activity',
    activityListOptions(subject, ownerId, repositoryId, { member: subject }),
  )
  const change = useRepository().useCommand('activity.record', {
    async mutationFn(command: Command) {
      const data =
        command.location === undefined ? { ...command, location: await captureLocation() } : command
      setRetry(data)
      return repositoryActivity({ data })
    },
    async onSuccess(result) {
      setRetry(undefined)
      if (
        result.status === 'ok' ||
        result.status === 'conflict' ||
        result.status === 'forbidden' ||
        result.status === 'unauthenticated'
      )
        await refreshFamilies(client, [
          [...repositoryKeys.activity(subject, ownerId), repositoryId],
        ])
    },
  })

  const data = query.data
  // Do not render even disabled buttons during the initial eligibility check,
  // after denial, or when the server cannot confirm the current scope.
  if (query.isError)
    return (
      <p role="alert" className="text-sm">
        {failureText(query.error)}{' '}
        <Button type="button" size="sm" variant="link" onClick={() => void query.refetch()}>
          {m.reload_check_in_status()}
        </Button>
      </p>
    )
  if (!data || data.status !== 'ok' || !('sessions' in data)) return null
  if (change.data?.status === 'forbidden' || change.data?.status === 'unauthenticated') return null
  const current = data.current
  const activeElsewhere = data.activeElsewhere
  const disabled = archived || change.isPending || data.archived
  const locationErrors = {
    'location-required': m.check_in_location_required(),
    'outside-geofence': m.check_in_outside_geofence(),
    'location-inaccurate': m.check_in_location_inaccurate(),
  }

  const submit = (action: Command['action']) => {
    if (disabled || activeElsewhere || (action === 'check-out' ? !current : current)) return
    const identity = {
      ownerId,
      repositoryId,
      requestId: crypto.randomUUID(),
      expectedOwnerGeneration: data.ownerGeneration,
    }
    change.mutate(
      retry?.action === action
        ? retry
        : action === 'check-out' && current
          ? { ...identity, action, sessionId: current.id }
          : { ...identity, action: 'check-in' },
    )
  }

  return (
    <>
      <span id={locationNotice} className="sr-only">
        {m.check_in_location_notice()}
      </span>
      <div className="flex gap-1" role="group" aria-label={m.check_in_out()}>
        <CheckInButton
          disabled={disabled || activeElsewhere || Boolean(current)}
          locationNotice={locationNotice}
          onClick={() => submit('check-in')}
        />
        <CheckOutButton
          disabled={disabled || activeElsewhere || !current}
          locationNotice={locationNotice}
          onClick={() => submit('check-out')}
        />
      </div>
      {change.isSuccess &&
        change.data.status === 'ok' &&
        change.variables.action === 'check-out' &&
        !current &&
        renderCheckout?.(change.variables.sessionId)}
      <ActiveSession elsewhere={activeElsewhere} checkedInAt={current?.checkedInAt} />
      {change.isError && (
        <p role="alert" className="text-sm">
          {failureText(change.error)}
        </p>
      )}
      {change.data && change.data.status !== 'ok' && (
        <p role="alert" className="text-sm">
          {change.data.status in locationErrors
            ? locationErrors[change.data.status as keyof typeof locationErrors]
            : change.data.status}
        </p>
      )}
      {change.data?.status === 'ok' && !change.isPending && (
        <p role="status" className="sr-only">
          {change.variables?.action === 'check-in' ? m.checked_in() : m.checked_out()}
        </p>
      )}
    </>
  )
}

function ActiveSession({ elsewhere, checkedInAt }: { elsewhere: boolean; checkedInAt?: number }) {
  if (elsewhere)
    return (
      <p role="status" className="text-sm">
        {m.check_in_active_elsewhere()}
      </p>
    )
  if (checkedInAt === undefined) return null
  return (
    <p className="text-sm">
      {m.checked_in()} · {formatDateTime(checkedInAt)}
    </p>
  )
}

type SessionControl = { disabled: boolean; locationNotice: string; onClick: () => void }
function CheckInButton(props: SessionControl) {
  return (
    <SessionButton {...props} operation="checkIn">
      <LogIn aria-hidden="true" />
      {m.check_in()}
    </SessionButton>
  )
}
function CheckOutButton(props: SessionControl) {
  return (
    <SessionButton {...props} operation="checkOut">
      <LogOut aria-hidden="true" />
      {m.check_out()}
    </SessionButton>
  )
}
function SessionButton({
  locationNotice,
  operation,
  ...props
}: SessionControl & { operation: 'checkIn' | 'checkOut'; children: ReactNode }) {
  return (
    <Button
      size="sm"
      type="button"
      variant="outline"
      aria-describedby={locationNotice}
      title={m.check_in_location_notice()}
      data-operation-id={contract.actions[operation].operationId}
      {...props}
    />
  )
}
