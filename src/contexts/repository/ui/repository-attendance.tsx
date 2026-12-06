import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Button } from '../../../shadcn/components/ui/button'
import { failureText } from '../../../integrations/http/failure-text'
import { repositoryAttendance } from '../adapters/in/attendance.functions'
import type { AttendanceInput, AttendanceLocation } from '../contracts/attendance'

type Command = Exclude<AttendanceInput, { action: 'list' }>
const time = new Intl.DateTimeFormat('zh-TW', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Taipei',
})

function captureLocation(): Promise<AttendanceLocation | null> {
  if (!navigator.geolocation) return Promise.resolve(null)
  return new Promise((resolve) => navigator.geolocation.getCurrentPosition(
    ({ coords: { latitude, longitude, accuracy }, timestamp }) =>
      resolve({ latitude, longitude, accuracy, capturedAt: Math.trunc(timestamp) }),
    () => resolve(null),
    { maximumAge: 0, timeout: 5000 },
  ))
}

function Location({ value }: { value?: AttendanceLocation | null }) {
  if (!value) return <span>未取得位置</span>
  return (
    <span className="whitespace-nowrap" title={time.format(value.capturedAt)}>
      {value.latitude.toFixed(6)}, {value.longitude.toFixed(6)}（±{Math.ceil(value.accuracy)} 公尺）
    </span>
  )
}

export function RepositoryAttendance({
  ownerId, repositoryId, subject,
}: { ownerId: string; repositoryId: string; subject: string }) {
  const [retry, setRetry] = useState<Command>()
  const [filters, setFilters] = useState<{ member?: string; from?: number; until?: number }>({})
  const query = useQuery({
    queryKey: ['repository.attendance', subject, ownerId, repositoryId, filters],
    placeholderData: (previous) => previous,
    queryFn: () => repositoryAttendance({ data: { action: 'list', ownerId, repositoryId, ...filters } }),
  })
  const change = useMutation({
    async mutationFn(command: Command) {
      const data = command.location === undefined
        ? { ...command, location: await captureLocation() }
        : command
      setRetry(data)
      return repositoryAttendance({ data })
    },
    async onSuccess(result) {
      setRetry(undefined)
      if (result.status === 'ok' || result.status === 'conflict') await query.refetch()
    },
  })

  if (query.isPending) return <p role="status">載入出勤紀錄…</p>
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  const data = query.data
  if (data.status !== 'ok' || !('sessions' in data)) return <p role="alert">{data.status}</p>

  const submit = () => {
    if (change.isPending || data.archived) return
    const scope = { ownerId, repositoryId, requestId: crypto.randomUUID() }
    const input: Command = retry ?? (data.current
      ? { ...scope, action: 'check-out', sessionId: data.current.id }
      : { ...scope, action: 'check-in' })
    change.mutate(input)
  }

  return (
    <section className="max-w-4xl space-y-5">
      <h2 className="text-xl font-semibold">Attendance</h2>
      <p className="text-sm text-muted-foreground">簽到及簽退時會各取得一次位置供出勤備查。未取得位置仍可打卡。</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={submit} disabled={change.isPending || query.isPlaceholderData || data.archived}>
          {retry && change.isError ? '重試同一筆操作' : data.current ? '簽退' : '簽到'}
        </Button>
        {data.current && <p role="status">已簽到 · {time.format(data.current.checkedInAt)}</p>}
        {data.archived && <p>儲存庫已封存，出勤紀錄為唯讀。</p>}
      </div>
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
      {change.data && change.data.status !== 'ok' && <p role="alert">{change.data.status}</p>}
      <h3 className="font-medium">{data.canManage ? '儲存庫出勤紀錄' : '我的出勤紀錄'}</h3>
      {data.canManage && (
        <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => {
          event.preventDefault()
          const fields = new FormData(event.currentTarget)
          const member = String(fields.get('member') ?? '').trim() || undefined
          const day = String(fields.get('day') ?? '')
          const from = day ? Date.parse(day + 'T00:00:00+08:00') : undefined
          setFilters({ member, from, until: from === undefined ? undefined : from + 86_400_000 })
        }}>
          <label className="grid gap-1">成員 ID
            <input name="member" maxLength={128} className="rounded border px-2 py-1" />
          </label>
          <label className="grid gap-1">簽到日期
            <input type="date" name="day" className="rounded border px-2 py-1" />
          </label>
          <Button type="submit" variant="outline">篩選紀錄</Button>
        </form>
      )}
      {query.isPlaceholderData && <p role="status">更新出勤紀錄…</p>}
      {data.sessions.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b">
                {data.canManage && <th className="p-2">成員</th>}
                <th className="p-2">簽到</th>
                <th className="p-2">簽到位置</th>
                <th className="p-2">簽退</th>
                <th className="p-2">簽退位置</th>
                <th className="p-2">時長</th>
              </tr>
            </thead>
            <tbody>
              {data.sessions.map((session) => {
                const minutes = session.checkedOutAt === undefined ? undefined :
                  Math.floor((session.checkedOutAt - session.checkedInAt) / 60_000)
                return (
                  <tr key={session.id} className="border-b">
                    {data.canManage && <td className="p-2 break-all">{session.subject === subject ? '本人' : session.subject}</td>}
                    <td className="p-2">{time.format(session.checkedInAt)}</td>
                    <td className="p-2"><Location value={session.checkInLocation} /></td>
                    <td className="p-2">{session.checkedOutAt === undefined ? '未簽退' : time.format(session.checkedOutAt)}</td>
                    <td className="p-2">{session.checkedOutAt === undefined ? '—' : <Location value={session.checkOutLocation} />}</td>
                    <td className="p-2">{minutes === undefined ? '—' : `${Math.floor(minutes / 60)} 小時 ${minutes % 60} 分`}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : <p className="text-sm text-muted-foreground">尚無出勤紀錄。</p>}
    </section>
  )
}
