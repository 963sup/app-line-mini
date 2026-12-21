import { CheckoutTime } from './workforce-working-time.view'
import { refreshFamilies } from '../../../query/query-refresh.model'
import { useWorkforce } from '../workforce-query-keys.model'
import { activityListOptions } from './workforce-activity-list-query.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useQueryClient } from '@tanstack/react-query'
import { formatDateTime } from '@/interfaces/app/i18n/i18n-formatting.model'
import { LogIn, LogOut } from 'lucide-react'
import { repositoryActivityContract } from '../../../../../contexts/operations/contracts/workforce-activity-repository-activity.contract'
import { useId, useState } from 'react'
import type { ReactNode } from 'react'
import type {
  ActivityInput,
  ActivityLocation,
} from '../../../../../contexts/operations/contracts/workforce-client.api'
import { repositoryActivity } from '../../../../../contexts/operations/adapters/inbound/functions/workforce/activity/repository-activity.functions'
import { Button } from '../../../../shadcn/components/ui/button'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'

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
  intent?: Command['action']
  expectedGeneration?: number
  destination?: Extract<Command, { action: 'check-out' }>['destination']
  expectedSessionId?: string
  expectedMovementId?: string
  onConfirmed?: () => void
}

/** Manual Actions use the Activity receipt, never a queued workflow attempt.
 * Reset pending location and retry state when the viewer or repository changes. */
export function RepositoryCheckInButtons(props: CheckInScope) {
  return (
    <AuthorizedCheckIn
      key={JSON.stringify([props.subject, props.ownerId, props.repositoryId, props.destination])}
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
  intent,
  expectedGeneration,
  expectedSessionId,
  expectedMovementId,
  destination,
  onConfirmed,
}: CheckInScope) {
  const client = useQueryClient()
  const locationNotice = useId()
  const [retry, setRetry] = useState<Command>()
  const { sources, useView, useCommand } = useWorkforce()
  const query = useView(
    'activity',
    activityListOptions(subject, ownerId, repositoryId, { member: subject }),
  )
  const change = useCommand('activity.record', {
    async mutationFn(command: Command) {
      const data =
        command.location === undefined ? { ...command, location: await captureLocation() } : command
      if (!data.location) return { status: 'location-required' } as const
      setRetry(data)
      return repositoryActivity({ data })
    },
    async onSettled(result) {
      if (result) setRetry(undefined)
      if (
        !result ||
        result.status === 'ok' ||
        result.status === 'conflict' ||
        result.status === 'forbidden' ||
        result.status === 'unauthenticated'
      )
        await refreshFamilies(client, [
          sources.activity(subject, ownerId),
          sources.time(subject, ownerId),
          sources.activeParticipation(subject),
          sources.eligibleParticipation(subject),
        ])
      if (result?.status === 'ok') onConfirmed?.()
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
  if (!data || data.status !== 'ok' || !('sessions' in data))
    return intent ? (
      <p role={query.isPending ? 'status' : 'alert'}>
        {query.isPending ? m.human_loading() : m.human_denied()}
      </p>
    ) : null
  if (change.data?.status === 'forbidden' || change.data?.status === 'unauthenticated')
    return intent ? <p role="alert">{m.human_denied()}</p> : null
  const current = data.current
  const activeElsewhere = data.activeElsewhere
  const disabled =
    archived ||
    change.isPending ||
    data.archived ||
    query.isFetching ||
    retry !== undefined ||
    (expectedGeneration !== undefined && expectedGeneration !== data.ownerGeneration) ||
    (expectedSessionId !== undefined && expectedSessionId !== current?.id)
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
      expectedSubject: subject,
      ...(intent && { notifySelf: true as const }),
      requestId: crypto.randomUUID(),
      expectedOwnerGeneration: data.ownerGeneration,
    }
    change.mutate(
      action === 'check-out' && current
        ? { ...identity, action, sessionId: current.id, ...(destination && { destination }) }
        : { ...identity, action: 'check-in', ...(expectedMovementId && { expectedMovementId }) },
    )
  }

  return (
    <>
      <span id={locationNotice} className="sr-only">
        {m.check_in_location_notice()}
      </span>
      <div className="flex gap-1" role="group" aria-label={m.check_in_out()}>
        {(!intent || intent === 'check-in') && (
          <CheckInButton
            disabled={disabled || activeElsewhere || Boolean(current)}
            locationNotice={locationNotice}
            onClick={() => submit('check-in')}
          />
        )}
        {(!intent || intent === 'check-out') && (
          <CheckOutButton
            moving={!!destination}
            disabled={disabled || activeElsewhere || !current}
            locationNotice={locationNotice}
            onClick={() => submit('check-out')}
          />
        )}
        {retry && change.isError && (
          <Button
            type="button"
            disabled={query.isFetching || data.archived}
            onClick={() => change.mutate(retry)}
          >
            {m.replay_operation()}
          </Button>
        )}
      </div>
      {change.isSuccess &&
        change.data.status === 'ok' &&
        change.variables.action === 'check-out' &&
        !current && (
          <>
            <CheckoutTime
              subject={subject}
              ownerId={ownerId}
              repositoryId={repositoryId}
              sessionId={change.variables.sessionId}
            />
            {renderCheckout?.(change.variables.sessionId)}
          </>
        )}
      {intent && <p className="text-sm">{m.check_in_location_notice()}</p>}
      {intent &&
        (data.archived ||
          (expectedGeneration !== undefined && expectedGeneration !== data.ownerGeneration) ||
          (expectedSessionId !== undefined && expectedSessionId !== current?.id)) && (
          <p role="alert">{m.human_conflict()}</p>
        )}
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
function CheckOutButton({ moving, ...props }: SessionControl & { moving: boolean }) {
  return (
    <SessionButton {...props} operation="checkOut">
      <LogOut aria-hidden="true" />
      {moving ? m.move_start() : m.check_out()}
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
      data-operation-id={repositoryActivityContract.actions[operation].operationId}
      {...props}
    />
  )
}
