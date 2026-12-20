import { formatDateTime } from '@/interfaces/app/i18n/i18n-formatting.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/interfaces/shadcn/components/ui/table'
import type { repositoryActivity } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/activity/repository-activity.functions'
import type { ActivityLocation } from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'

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

type Activity = Extract<Awaited<ReturnType<typeof repositoryActivity>>, { sessions: unknown }>
type Session = Activity['sessions'][number]

/** Render the authorized page or a single receipt without fetching another resource. */
export function SessionList({
  data,
  subject,
}: {
  data: Pick<Activity, 'sessions' | 'canManage'>
  subject: string
}) {
  return data.sessions.length ? (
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
        {data.sessions.map((session) => (
          <SessionDetail
            key={session.id}
            session={session}
            subject={subject}
            showMember={data.canManage}
          />
        ))}
      </TableBody>
    </Table>
  ) : (
    <p className="text-sm text-muted-foreground">{m.no_activity_records()}</p>
  )
}
function SessionDetail({
  session,
  subject,
  showMember,
}: {
  session: Session
  subject: string
  showMember: boolean
}) {
  const minutes =
    session.checkedOutAt === undefined
      ? undefined
      : Math.floor((session.checkedOutAt - session.checkedInAt) / 60_000)
  return (
    <TableRow>
      {showMember && (
        <TableCell className="break-all">
          {session.subject === subject ? m.self() : session.subject}
        </TableCell>
      )}
      <TableCell>{time(session.checkedInAt)}</TableCell>
      <TableCell>
        <Location value={session.checkInLocation} />
      </TableCell>
      <TableCell>
        {session.checkedOutAt === undefined ? m.not_checked_out() : time(session.checkedOutAt)}
      </TableCell>
      <TableCell>
        {session.checkedOutAt === undefined ? '—' : <Location value={session.checkOutLocation} />}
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
}
