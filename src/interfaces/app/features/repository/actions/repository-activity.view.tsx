import { useRepository } from '../repository-use-repository.model'
import { formText } from '@/interfaces/shadcn/lib/form-text'
import { activityListOptions } from '../sources/repository-activity-list-query.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { SessionList } from './repository-session-list.view'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { Button } from '../../../../shadcn/components/ui/button'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { repositoryActivity } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/activity/repository-activity.functions'

/** Read source-authorized sessions independently of workflow runs and their permissions. */
export function RepositoryActivity({
  ownerId,
  repositoryId,
  subject,
  sessionId,
  renderReviews,
  renderParticipation,
}: {
  ownerId: string
  repositoryId: string
  subject: string
  sessionId?: string
  renderParticipation?: (
    generation: number,
    sessions: Array<{ id: string; checkedInAt: number }>,
  ) => ReactNode
  renderReviews?: (ids: Array<string>) => ReactNode
}) {
  const [filters, setFilters] = useState<{ member?: string; from?: number; until?: number }>({})
  const list = activityListOptions(subject, ownerId, repositoryId, filters, sessionId)
  const { sources, useView } = useRepository()
  const query = useView('activity', list)
  const [showCalendar, setShowCalendar] = useState(false)
  const calendarKey = [
    ...sources.activity(subject, ownerId),
    repositoryId,
    filters,
    'participation',
  ]
  const participation = useView('participation', {
    queryKey: calendarKey,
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

  const ids = data.sessions
    .filter(
      (row) =>
        row.subject === subject && row.checkedOutAt !== undefined && /^[a-f0-9]{64}$/.test(row.id),
    )
    .map((row) => row.id)
  return (
    <section className="max-w-4xl space-y-5">
      <h2 className="text-lg font-semibold">{m.activity_nav()}</h2>
      <p className="text-sm text-muted-foreground">{m.check_in_location_description()}</p>
      {data.archived && <p>{m.archived_activity_readonly()}</p>}
      {!sessionId &&
        renderParticipation?.(
          data.ownerGeneration,
          data.sessions.filter((row) => row.subject === subject),
        )}
      <h3 className="font-medium">
        {data.canManage ? m.repository_activity_records() : m.my_activity_records()}
      </h3>
      {!sessionId && data.canManage && (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            const fields = new FormData(event.currentTarget)
            const member = formText(fields.get('member')).trim() || undefined
            const day = formText(fields.get('day'))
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
      {!sessionId && (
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
                    .sort((left, right) => (left < right ? -1 : left > right ? 1 : 0))
                    .map(([day, count]) => (
                      <li key={day}>{m.check_in_count_date({ date: day, count })}</li>
                    ))}
                </ul>
              </>
            ) : (
              <p role="status">{m.loading_activity_calendar()}</p>
            ))}
        </details>
      )}
      {query.isPlaceholderData && <p role="status">{m.refreshing_activity_records()}</p>}
      <SessionList data={data} subject={subject} />
      {ids.length > 0 && renderReviews?.(ids)}
    </section>
  )
}
