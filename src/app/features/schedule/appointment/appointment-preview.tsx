import * as m from '@/app/i18n/generated/messages.js'
import { formatDateTime } from '@/app/i18n/formatting'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/shadcn/components/ui/button'
import { failureText } from '@/app/feedback/failure-text'
import { personalAppointmentOptions } from './appointment-query'

/** Upcoming personal appointments; excludes cancelled and already started records without changing source state. */
export function AppointmentPreview({ subject }: { subject: string }) {
  const query = useQuery(personalAppointmentOptions(subject))
  if (query.isPending) return <p role="status">{m.loading_personal_schedules()}</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          {m.retry()}
        </Button>
      </p>
    )
  const upcoming = (query.data ?? [])
    .filter((row) => row.state === 'scheduled' && row.startsAt > Date.now())
    .sort((a, b) => a.startsAt - b.startsAt)
  return upcoming.length ? (
    <ul className="resource-list">
      {upcoming.slice(0, 5).map((row) => (
        <li key={row.id} className="resource-list-row wrap-anywhere">
          <span>{row.title}</span>
          <time
            className="text-xs text-muted-foreground"
            dateTime={new Date(row.startsAt).toISOString()}
          >
            {formatDateTime(row.startsAt, { dateStyle: 'medium', timeStyle: 'short' })}
          </time>
        </li>
      ))}
    </ul>
  ) : (
    <p className="text-sm text-muted-foreground">{m.no_upcoming_appointments()}</p>
  )
}
