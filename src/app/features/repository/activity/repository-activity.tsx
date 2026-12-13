import { formatDateTime } from '@/app/i18n/formatting'
import * as m from '@/app/i18n/generated/messages.js'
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

const time = (value: number) =>
  formatDateTime(value, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Taipei',
  })

function Location({ value }: { value?: ActivityLocation | null }) {
  if (!value) return <span>{m.location_unavailable()}</span>
  return (
    <span className="whitespace-nowrap" title={time(value.capturedAt)}>
      {m.location_accuracy_value({
        latitude: value.latitude.toFixed(6),
        longitude: value.longitude.toFixed(6),
        accuracy: Math.ceil(value.accuracy),
      })}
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
  if (query.isPending) return <p role="status">{m.loading_activity_records()}</p>
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  const data = query.data
  if (data.status !== 'ok' || !('sessions' in data)) return <p role="alert">{data.status}</p>

  return (
    <section className="max-w-4xl space-y-5">
      <h2 className="text-lg font-semibold">{m.activity_nav()}</h2>
      <p className="text-sm text-muted-foreground">{m.check_in_location_description()}</p>
      {data.archived && <p>{m.archived_activity_readonly()}</p>}
      <h3 className="font-medium">
        {data.canManage ? m.repository_activity_records() : m.my_activity_records()}
      </h3>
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
            {m.member_id()}
            <Input name="member" maxLength={128} />
          </label>
          <label className="grid gap-1">
            {m.check_in_date()}
            <Input type="date" name="day" />
          </label>
          <Button size="sm" type="submit" variant="outline">
            {m.filter_records()}
          </Button>
        </form>
      )}
      <details onToggle={(event) => setShowCalendar(event.currentTarget.open)}>
        <summary>{m.activity_calendar_participants()}</summary>
        {showCalendar &&
          (participation.isError ? (
            <p role="alert">{failureText(participation.error)}</p>
          ) : participation.data ? (
            <>
              <p>
                {m.participant_count({ count: participation.data.participants.length })}{' '}
                {participation.data.participants.join('、')}
              </p>
              <ul>
                {Object.entries(participation.data.calendar)
                  .sort()
                  .map(([day, count]) => (
                    <li key={day}>{m.check_in_count_date({ date: day, count })}</li>
                  ))}
              </ul>
            </>
          ) : (
            <p role="status">{m.loading_activity_calendar()}</p>
          ))}
      </details>
      {query.isPlaceholderData && <p role="status">{m.refreshing_activity_records()}</p>}
      {data.sessions.length ? (
        <Table className="text-left">
          <TableHeader>
            <TableRow>
              {data.canManage && <TableHead>{m.members()}</TableHead>}
              <TableHead>{m.check_in()}</TableHead>
              <TableHead>{m.check_in_location()}</TableHead>
              <TableHead>{m.check_out()}</TableHead>
              <TableHead>{m.check_out_location()}</TableHead>
              <TableHead>{m.check_in_out_interval()}</TableHead>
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
                      {session.subject === subject ? m.self() : session.subject}
                    </TableCell>
                  )}
                  <TableCell>{time(session.checkedInAt)}</TableCell>
                  <TableCell>
                    <Location value={session.checkInLocation} />
                  </TableCell>
                  <TableCell>
                    {session.checkedOutAt === undefined
                      ? m.not_checked_out()
                      : time(session.checkedOutAt)}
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
                      : m.duration_hours_minutes({
                          hours: Math.floor(minutes / 60),
                          minutes: minutes % 60,
                        })}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      ) : (
        <p className="text-sm text-muted-foreground">{m.no_activity_records()}</p>
      )}
    </section>
  )
}
