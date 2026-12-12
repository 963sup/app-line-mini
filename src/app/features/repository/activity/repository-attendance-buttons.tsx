import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { LogIn, LogOut } from 'lucide-react'
import { useId, useState } from 'react'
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

export function RepositoryAttendanceButtons({
  ownerId,
  repositoryId,
  subject,
  archived,
}: {
  ownerId: string
  repositoryId: string
  subject: string
  archived: boolean
}) {
  const client = useQueryClient()
  const locationNotice = useId()
  const [retry, setRetry] = useState<Command>()
  const scope = [...repositoryKeys.activity(subject, ownerId), repositoryId]
  const query = useQuery({
    queryKey: [...scope, { member: subject }],
    enabled: !archived,
    queryFn: () =>
      repositoryActivity({ data: { action: 'list', ownerId, repositoryId, member: subject } }),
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
      if (result.status === 'ok' || result.status === 'conflict')
        await client.invalidateQueries({ queryKey: scope })
    },
  })

  const data = query.data
  if (data?.status === 'forbidden' || data?.status === 'unauthenticated') return null
  const current = data && 'sessions' in data ? data.current : undefined
  const disabled =
    archived || change.isPending || query.isError || !data || !('sessions' in data) || data.archived
  const locationErrors = {
    'location-required': '此地址已啟用物理圍籬，請允許定位後再打卡。',
    'outside-geofence': '你目前在打卡範圍外，請靠近設定的地址後再打卡。',
    'location-inaccurate': '目前定位精度不足，請移到空曠處後再試一次。',
  }
  const locationText = '打卡時會取得一次位置。啟用物理圍籬時，須在指定範圍內打卡。'

  const submit = (action: Command['action']) => {
    if (disabled || (action === 'check-out' ? !current : current)) return
    const identity = { ownerId, repositoryId, requestId: crypto.randomUUID() }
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
      <div className="flex flex-wrap gap-2" role="group" aria-label="出勤打卡">
        <Button
          size="sm"
          type="button"
          variant="outline"
          aria-describedby={locationNotice}
          title={locationText}
          disabled={disabled || Boolean(current)}
          onClick={() => submit('check-in')}
        >
          <LogIn aria-hidden="true" /> 簽到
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
          <LogOut aria-hidden="true" /> 簽退
        </Button>
      </div>
      {!archived && query.isError && (
        <p role="alert" className="text-sm">
          {failureText(query.error)}{' '}
          <Button type="button" size="sm" variant="link" onClick={() => void query.refetch()}>
            重載打卡狀態
          </Button>
        </p>
      )}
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
          {change.variables?.action === 'check-in' ? '已簽到' : '已簽退'}
        </p>
      )}
    </div>
  )
}
