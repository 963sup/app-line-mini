import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/shadcn/components/ui/table'
import { Input } from '@/shadcn/components/ui/input'
import { repositoryKeys } from '../query-keys'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '../../../../shadcn/components/ui/button'
import { failureText } from '@/app/feedback/failure-text'
import { repositoryActivity } from '../../../../routes/functions/activity/repository-activity.functions'
import type { ActivityLocation } from '../../../../contexts/repository/contracts/client.ts'

const time = new Intl.DateTimeFormat('zh-TW', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Taipei',
})

function Location({ value }: { value?: ActivityLocation | null }) {
  if (!value) return <span>未取得位置</span>
  return (
    <span className="whitespace-nowrap" title={time.format(value.capturedAt)}>
      {value.latitude.toFixed(6)}, {value.longitude.toFixed(6)}（±{Math.ceil(value.accuracy)} 公尺）
    </span>
  )
}

/** Uses the registry form controls for activity filters and source operations. */
export function RepositoryActivity({
  ownerId,
  repositoryId,
  subject,
}: {
  ownerId: string
  repositoryId: string
  subject: string
}) {
  const [filters, setFilters] = useState<{ member?: string; from?: number; until?: number }>({})
  const query = useQuery<Awaited<ReturnType<typeof repositoryActivity>>>({
    queryKey: [...repositoryKeys.activity(subject, ownerId), repositoryId, filters],
    placeholderData: (previous) => previous,
    queryFn: ({ signal }) =>
      repositoryActivity({ signal, data: { action: 'list', ownerId, repositoryId, ...filters } }),
  })
  const [showCalendar, setShowCalendar] = useState(false)
  const participation = useQuery({
    queryKey: [
      ...repositoryKeys.activity(subject, ownerId),
      repositoryId,
      filters,
      'participation',
    ],
    enabled: showCalendar,
    queryFn: async ({ signal }) => {
      const result = await repositoryActivity({
        signal,
        data: { action: 'participation', ownerId, repositoryId, ...filters },
      })
      if (!('participants' in result)) throw result
      return result
    },
  })
  if (query.isPending) return <p role="status">載入活動紀錄…</p>
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  const data = query.data
  if (data.status !== 'ok' || !('sessions' in data)) return <p role="alert">{data.status}</p>

  return (
    <section className="max-w-4xl space-y-5">
      <h2 className="text-lg font-semibold">Activity</h2>
      <p className="text-sm text-muted-foreground">
        簽到及簽退時會各取得一次位置供活動備查。地址啟用物理圍籬時，須在指定範圍內打卡。
      </p>
      {data.archived && <p>儲存庫已封存，活動紀錄為唯讀。</p>}
      <h3 className="font-medium">{data.canManage ? '儲存庫活動紀錄' : '我的活動紀錄'}</h3>
      {data.canManage && (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            const fields = new FormData(event.currentTarget)
            const member = String(fields.get('member') ?? '').trim() || undefined
            const day = String(fields.get('day') ?? '')
            const from = day ? Date.parse(day + 'T00:00:00+08:00') : undefined
            setFilters({ member, from, until: from === undefined ? undefined : from + 86_400_000 })
          }}
        >
          <label className="grid gap-1">
            成員 ID
            <Input name="member" maxLength={128} />
          </label>
          <label className="grid gap-1">
            簽到日期
            <Input type="date" name="day" />
          </label>
          <Button size="sm" type="submit" variant="outline">
            篩選紀錄
          </Button>
        </form>
      )}
      <details onToggle={(event) => setShowCalendar(event.currentTarget.open)}>
        <summary>活動日曆與參與者</summary>
        {showCalendar &&
          (participation.isError ? (
            <p role="alert">{failureText(participation.error)}</p>
          ) : participation.data ? (
            <>
              <p>
                參與者（{participation.data.participants.length}）{' '}
                {participation.data.participants.join('、')}
              </p>
              <ul>
                {Object.entries(participation.data.calendar)
                  .sort()
                  .map(([day, count]) => (
                    <li key={day}>
                      {day} · {count} 次簽到
                    </li>
                  ))}
              </ul>
            </>
          ) : (
            <p role="status">載入活動日曆…</p>
          ))}
      </details>
      {query.isPlaceholderData && <p role="status">更新活動紀錄…</p>}
      {data.sessions.length ? (
        <Table className="text-left">
          <TableHeader>
            <TableRow>
              {data.canManage && <TableHead>成員</TableHead>}
              <TableHead>簽到</TableHead>
              <TableHead>簽到位置</TableHead>
              <TableHead>簽退</TableHead>
              <TableHead>簽退位置</TableHead>
              <TableHead>時長</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.sessions.map((session) => {
              const minutes =
                session.checkedOutAt === undefined
                  ? undefined
                  : Math.floor((session.checkedOutAt - session.checkedInAt) / 60_000)
              return (
                <TableRow key={session.id}>
                  {data.canManage && (
                    <TableCell className="break-all">
                      {session.subject === subject ? '本人' : session.subject}
                    </TableCell>
                  )}
                  <TableCell>{time.format(session.checkedInAt)}</TableCell>
                  <TableCell>
                    <Location value={session.checkInLocation} />
                  </TableCell>
                  <TableCell>
                    {session.checkedOutAt === undefined
                      ? '未簽退'
                      : time.format(session.checkedOutAt)}
                  </TableCell>
                  <TableCell>
                    {session.checkedOutAt === undefined ? (
                      '—'
                    ) : (
                      <Location value={session.checkOutLocation} />
                    )}
                  </TableCell>
                  <TableCell>
                    {minutes === undefined
                      ? '—'
                      : `${Math.floor(minutes / 60)} 小時 ${minutes % 60} 分`}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      ) : (
        <p className="text-sm text-muted-foreground">尚無活動紀錄。</p>
      )}
    </section>
  )
}
