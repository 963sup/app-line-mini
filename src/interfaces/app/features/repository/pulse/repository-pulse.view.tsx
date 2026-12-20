import type { CloseReason } from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'
import { readPulse } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/pulse/read-pulse.functions'
import { useRepository } from '../repository-use-repository.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Suspense, lazy } from 'react'
import type { ReactNode } from 'react'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'

const VersionPulse = lazy(() =>
  import('../version-control/repository-version-pulse.view').then((module) => ({
    default: module.VersionPulse,
  })),
)
const PulseChart = lazy(() => import('./repository-pulse-chart.view'))

const labels = {
  completed: m.completed_zh,
  not_planned: m.issue_not_planned_full,
  duplicate: m.duplicate,
} satisfies Record<CloseReason, () => string>
export function RepositoryPulse({
  subject,
  ownerId,
  repositoryId,
  days,
  periodLinks,
  renderIssue,
  renderPull,
}: {
  subject: string
  ownerId: string
  repositoryId: string
  days: 7 | 30
  periodLinks: ReactNode
  renderPull: (number: number, title: string) => ReactNode
  renderIssue: (number: number) => ReactNode
}) {
  const { sources, useView } = useRepository()
  const query = useView('overview', {
    queryKey: [...sources.pulse(subject, ownerId, repositoryId), days],
    queryFn: async ({ signal }) => {
      const result = await readPulse({ data: { subject, repositoryId, days }, signal })
      if (result.status !== 'ok') throw result
      return result.pulse
    },
  })
  const pulse = query.data
  return (
    <section className="grid gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{m.pulse_nav()}</h2>
        <nav aria-label={m.statistics_period()} className="flex gap-2">
          {periodLinks}
        </nav>
      </header>
      {query.isError ? (
        <p role="alert">{failureText(query.error)}</p>
      ) : !pulse ? (
        <p role="status">{m.loading_activity()}</p>
      ) : (
        <>
          <section className="grid gap-3 ui-panel-spacious">
            <h3 className="font-semibold">{m.issue_activity_summary()}</h3>
            <p>
              {m.utc_date_range({
                from: pulse.daily[0].date,
                until: pulse.daily[pulse.daily.length - 1].date,
              })}
            </p>
            <p>
              {m.active_issue_total()} · {pulse.activeIssues}
            </p>
            <details>
              <summary className="cursor-pointer font-medium">
                {m.pulse_new_issues()} · {pulse.opened.length}
              </summary>
              <ul className="divide-y">
                {pulse.opened.map((event) => (
                  <li key={event.number} className="flex justify-between gap-2 py-2 text-sm">
                    {renderIssue(event.number)}{' '}
                    <span>{new Date(event.at).toISOString().slice(0, 10)}</span>
                  </li>
                ))}
              </ul>
            </details>
            <div className="grid grid-cols-2 gap-3">
              <p className="rounded-md border p-3 text-lg font-semibold tabular-nums">
                {m.closure_count({ count: pulse.closures })}
              </p>
              <p className="rounded-md border p-3 text-lg font-semibold tabular-nums">
                {m.distinct_issue_count({ count: pulse.issues })}
              </p>
            </div>
            <p>
              {labels.completed()} {pulse.reasons.completed} · {labels.not_planned()}{' '}
              {pulse.reasons.not_planned} · {labels.duplicate()} {pulse.reasons.duplicate}
            </p>
            <p>
              {m.period_repository_participants({
                names: pulse.participants.join('、') || m.no_records(),
              })}
            </p>
            <p className="text-sm text-muted-foreground">{m.issue_close_coverage()}</p>
          </section>
          {pulse.daily.length > 0 && (
            <Suspense fallback={<p role="status">{m.loading_version_activity()}</p>}>
              <VersionPulse
                scope={{ subject, ownerId, repositoryId }}
                renderPull={renderPull}
                from={pulse.from}
                until={pulse.until}
              />
            </Suspense>
          )}
          <Suspense fallback={<p role="status">{m.loading_chart()}</p>}>
            <PulseChart key={days} daily={pulse.daily} opened={pulse.opened} />
          </Suspense>
          {pulse.closures === 0 ? (
            <p>{m.no_issue_closures_period()}</p>
          ) : (
            <section>
              <h3 className="font-semibold">{m.recent_closure_activity()}</h3>
              <ul className="divide-y">
                {pulse.recent.map((event) => (
                  <li key={event.id} className="flex flex-wrap justify-between gap-2 py-2">
                    {renderIssue(event.number)}
                    <span>
                      {labels[event.reason]()} · {new Date(event.at).toISOString().slice(0, 10)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </section>
  )
}
