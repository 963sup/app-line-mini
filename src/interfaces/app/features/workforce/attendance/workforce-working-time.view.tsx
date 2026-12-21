import { isOrganizationId } from '../../../../../contexts/governance/contracts/organization-client.api'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useWorkforce } from '../workforce-query-keys.model'
import { activityListOptions } from './workforce-activity-list-query.model'
import type { repositoryActivity } from '../../../../../contexts/operations/adapters/inbound/functions/workforce/activity/repository-activity.functions'
import { Button } from '../../../../shadcn/components/ui/button'

type Receipt = Extract<Awaited<ReturnType<typeof repositoryActivity>>, { sessions: unknown }>
function duration(ms: number) {
  const minutes = Math.floor(ms / 60000)
  return m.duration_hours_minutes({ hours: Math.floor(minutes / 60), minutes: minutes % 60 })
}
export function CheckoutTime(props: {
  subject: string
  ownerId: string
  repositoryId: string
  sessionId: string
}) {
  return isOrganizationId(props.ownerId) ? <OrganizationCheckout {...props} /> : null
}
function OrganizationCheckout({
  subject,
  ownerId,
  repositoryId,
  sessionId,
}: {
  subject: string
  ownerId: string
  repositoryId: string
  sessionId: string
}) {
  const { useView } = useWorkforce()
  const query = useView(
    'activity',
    activityListOptions(subject, ownerId, repositoryId, {}, sessionId),
  )
  if (query.isPending) return <p role="status">{m.loading_activity_records()}</p>
  if (query.isError)
    return (
      <p role="alert">
        {m.work_time_unavailable()}{' '}
        <Button variant="link" onClick={() => void query.refetch()}>
          {m.reload_check_in_status()}
        </Button>
      </p>
    )
  const data = query.data
  if (!('sessions' in data) || !data.workingTime)
    return <p role="status">{m.work_time_unavailable()}</p>
  return <WorkingTimeSummary value={data.workingTime} />
}

export function WorkingTimeSummary({ value }: { value: NonNullable<Receipt['workingTime']> }) {
  const kinds = {
    'working-day': m.work_time_workday,
    'rest-day': m.work_time_rest,
    'regular-day-off': m.work_time_off,
    'public-holiday': m.work_time_holiday,
  }
  return (
    <section
      className="order-last col-span-full grid min-w-0 gap-3 rounded-lg border p-4 text-sm tabular-nums"
      aria-live="polite"
    >
      <h3 className="font-semibold">{m.work_time_title()}</h3>
      <p>
        {m.work_time_session()} · {duration(value.elapsedMs)}
      </p>
      {value.status === 'calculated' ? (
        <>
          <p className="text-muted-foreground">{m.work_time_scope()}</p>
          {value.days.map((day) => (
            <div key={day.date} className="grid gap-2 border-t pt-3">
              <h4 className="font-medium">
                {day.date} · {kinds[day.kind]()}
              </h4>
              <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1">
                <dt>{m.work_time_observed()}</dt>
                <dd>{duration(day.observedMs)}</dd>
                <dt>{m.work_time_break()}</dt>
                <dd>{duration(day.deductedMs)}</dd>
                <dt>{m.work_time_worked()}</dt>
                <dd>{duration(day.workedMs)}</dd>
                <dt>{m.work_time_normal()}</dt>
                <dd>{duration(day.regularMs)}</dd>
                <dt className="font-semibold">{m.work_time_candidate()}</dt>
                <dd className="font-semibold">{duration(day.overtimeCandidateMs)}</dd>
                <dt>{m.work_time_period()}</dt>
                <dd>
                  {duration(day.periodWorkedMs)} / {duration(day.periodLimitMs)}
                </dd>
              </dl>
            </div>
          ))}
        </>
      ) : (
        <p>{value.status === 'missing-plan' ? m.work_time_missing() : m.work_time_incomplete()}</p>
      )}
    </section>
  )
}
