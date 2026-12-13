import * as m from '@/app/i18n/generated/messages.js'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { LogIn, LogOut } from 'lucide-react'
import { useId, useState } from 'react'
import { isOrganizationId } from '../../../../contexts/account/contracts/client'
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
  if (!navigator.geolocation) return Promise.resolve(null)
  return new Promise((resolve) =>
    navigator.geolocation.getCurrentPosition(
      ({ coords: { latitude, longitude, accuracy }, timestamp }) =>
        resolve({ latitude, longitude, accuracy, capturedAt: Math.trunc(timestamp) }),
      () => resolve(null),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 5000 },
    ),
  )
}

type AttendanceScope = {
  ownerId: string
  repositoryId: string
  subject: string
  archived: boolean
}

/** Attendance is applicable only to organization repositories. The source list response
 * must also confirm current membership and repository access before exposing any action.
 */
export function RepositoryAttendanceButtons(props: AttendanceScope) {
  if (!isOrganizationId(props.ownerId)) return null
  return (
    <AuthorizedAttendance
      key={JSON.stringify([props.subject, props.ownerId, props.repositoryId])}
      {...props}
    />
  )
}

function AuthorizedAttendance({ ownerId, repositoryId, subject, archived }: AttendanceScope) {
  const client = useQueryClient()
  const locationNotice = useId()
  const [retry, setRetry] = useState<Command>()
  const scope = [...repositoryKeys.activity(subject, ownerId), repositoryId]
  const query = useQuery({
    queryKey: [...scope, { member: subject }],
    queryFn: ({ signal }) =>
      repositoryActivity({
        signal,
        data: { action: 'list', ownerId, repositoryId, member: subject },
      }),
  })
  const change = useMutation({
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
        await client.invalidateQueries({ queryKey: scope })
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
          {m.reload_attendance()}
        </Button>
      </p>
    )
  if (!data || data.status !== 'ok' || !('sessions' in data)) return null
  if (change.data?.status === 'forbidden' || change.data?.status === 'unauthenticated') return null
  const current = data.current
  const disabled = archived || change.isPending || data.archived
  const locationErrors = {
    'location-required': m.attendance_location_required(),
    'outside-geofence': m.attendance_outside_geofence(),
    'location-inaccurate': m.attendance_location_inaccurate(),
  }
  const locationText = m.attendance_location_notice()

  const submit = (action: Command['action']) => {
    if (disabled || (action === 'check-out' ? !current : current)) return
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
    <div className="grid min-w-0 gap-1">
      <span id={locationNotice} className="sr-only">
        {locationText}
      </span>
      <div className="flex flex-wrap gap-2" role="group" aria-label={m.attendance()}>
        <Button
          size="sm"
          type="button"
          variant="outline"
          aria-describedby={locationNotice}
          title={locationText}
          disabled={disabled || Boolean(current)}
          onClick={() => submit('check-in')}
        >
          <LogIn aria-hidden="true" /> {m.check_in()}
        </Button>
        <Button
          size="sm"
          type="button"
          variant="outline"
          aria-describedby={locationNotice}
          title={locationText}
          disabled={disabled || !current}
          onClick={() => submit('check-out')}
        >
          <LogOut aria-hidden="true" /> {m.check_out()}
        </Button>
      </div>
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
    </div>
  )
}
