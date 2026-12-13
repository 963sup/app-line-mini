import * as m from '@/app/i18n/generated/messages.js'
import { useQuery, queryOptions } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Button } from '@/shadcn/components/ui/button'
import { failureText } from '@/app/feedback/failure-text'
import { run as read } from '../../../../routes/functions/repository/insights/read-source-insights.functions'
import type { VersionScope } from '../../../../contexts/repository/contracts/client.ts'

type Section = 'community' | 'traffic' | 'dependency' | 'actions'
export function sourceInsightOptions(scope: VersionScope, section: Section) {
  return queryOptions({
    queryKey: [
      'repository.source-insights',
      scope.subject,
      scope.ownerId,
      scope.repositoryId,
      section,
    ],
    queryFn: async ({ signal }) => {
      const result = await read({ data: { ...scope, section }, signal })
      if (result.status !== 'ok') throw result
      if (result.section !== section) throw new Error('Unexpected insight projection')
      return result
    },
  })
}

type Row = { day: string; value: number | null }
function Series({
  title,
  rows,
  unit = '次',
}: {
  title: string
  rows: readonly Row[]
  unit?: string
}) {
  const max = Math.max(1, ...rows.map((row) => row.value ?? 0))
  return (
    <article className="grid min-w-0 gap-2 ui-panel">
      <h3 className="font-semibold">{title}</h3>
      <ol aria-label={title} className="grid gap-1">
        {rows.map((row) => (
          <li
            key={row.day}
            className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 text-xs"
          >
            <span>{row.day}</span>
            <div aria-hidden="true" className="h-3 overflow-hidden rounded bg-muted">
              {row.value !== null && (
                <div
                  className="h-full bg-primary"
                  style={{ width: (row.value / max) * 100 + '%' }}
                />
              )}
            </div>
            <span className="tabular-nums">
              {row.value === null ? '—' : row.value + ' ' + unit}
            </span>
          </li>
        ))}
      </ol>
    </article>
  )
}
type Endpoint = { repositoryId: string; ownerId: string; number: number; title: string }
type Edge = { source: Endpoint; target: Endpoint }

export function SourceInsights({
  scope,
  section,
  performance = false,
  renderIssue,
}: {
  scope: VersionScope
  section: Section
  performance?: boolean
  renderIssue: (ownerId: string, repositoryId: string, number: number, title: string) => ReactNode
}) {
  const query = useQuery(sourceInsightOptions(scope, section))
  if (query.isPending) return <p role="status">{m.loading_source_insights()}</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          {m.retry()}
        </Button>
      </p>
    )
  const result = query.data
  if (result.section === 'community')
    return (
      <section className="grid gap-3">
        <p className="text-sm text-muted-foreground">{m.community_activity_scope()}</p>
        {(result.unknown > 0 || result.limited) && (
          <p role="status" className="text-xs text-muted-foreground">
            {m.incomplete_history_metadata()} {m.unknown_record_count({ count: result.unknown })}
            {result.limited ? m.candidate_limit_reached() : ''}
          </p>
        )}
        <div className="grid gap-3 lg:grid-cols-2">
          <Series
            title="Contribution activity"
            rows={result.daily.map((d) => ({ day: d.day, value: d.discussions + d.comments }))}
          />
          <Series
            title="Discussions page views"
            rows={result.traffic.map((d) => ({ day: d.day, value: d.discussions }))}
          />
          <Series
            title="Discussions daily contributors"
            rows={result.daily.map((d) => ({ day: d.day, value: d.contributors }))}
            unit="人"
          />
          <Series
            title="Discussions new contributors"
            rows={result.daily.map((d) => ({ day: d.day, value: d.first }))}
            unit="人"
          />
        </div>
        <p className="text-xs text-muted-foreground">{m.traffic_coverage()}</p>
      </section>
    )
  if (result.section === 'traffic')
    return (
      <section className="grid gap-3">
        <p className="text-sm text-muted-foreground">{m.traffic_observation_scope()}</p>
        <div className="grid gap-3 lg:grid-cols-2">
          <Series
            title={m.views_nav()}
            rows={result.daily.map((d) => ({ day: d.day, value: d.views }))}
          />
          <Series
            title="Unique daily visitors"
            rows={result.daily.map((d) => ({ day: d.day, value: d.unique }))}
            unit="人"
          />
        </div>
        <article className="grid gap-2 ui-panel">
          <h3 className="font-semibold">Popular content</h3>
          {result.sections.length ? (
            <ol className="divide-y">
              {result.sections.map((row) => (
                <li key={row.section} className="flex justify-between gap-2 py-2 text-sm">
                  <span>{row.section}</span>
                  <span>{row.count}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p>{m.no_traffic_observations()}</p>
          )}
        </article>
        <p className="text-xs text-muted-foreground">
          {m.uncollected_day_note()}
          {result.daily.some((d) => d.limited)
            ? m.daily_traffic_cap_reached()
            : m.daily_observation_cap()}
        </p>
      </section>
    )
  if (result.section === 'dependency') {
    function list(title: string, edges: Edge[]) {
      return (
        <article className="grid gap-2 ui-panel">
          <h3 className="font-semibold">
            {title} · {edges.length}
          </h3>
          {edges.length ? (
            <ul className="divide-y">
              {edges.map((edge) => (
                <li
                  key={JSON.stringify([
                    edge.source.repositoryId,
                    edge.source.number,
                    edge.target.repositoryId,
                    edge.target.number,
                  ])}
                  className="grid gap-1 py-2 text-sm"
                >
                  <div className="break-words">
                    {renderIssue(
                      edge.source.ownerId,
                      edge.source.repositoryId,
                      edge.source.number,
                      edge.source.title,
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground">↓ blocks</span>
                  <div className="break-words">
                    {renderIssue(
                      edge.target.ownerId,
                      edge.target.repositoryId,
                      edge.target.number,
                      edge.target.title,
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{m.no_readable_blockers()}</p>
          )}
        </article>
      )
    }
    return (
      <section className="grid gap-3">
        <p className="text-sm text-muted-foreground">{m.direct_issue_dependency_scope()}</p>
        <div className="grid gap-3 lg:grid-cols-2">
          {list('Dependencies', result.dependencies)}
          {list('Dependents', result.dependents)}
        </div>
      </section>
    )
  }
  if (performance)
    return (
      <section className="grid gap-3">
        <h3 className="font-semibold">Internal workflow performance</h3>
        <p className="text-sm text-muted-foreground">{m.issue_closed_subscription_latency()}</p>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {[
            ['Measured runs', String(result.measured)],
            [
              'Average queue delay',
              result.averageQueueMs === null
                ? '尚無測量'
                : Math.round(result.averageQueueMs) + ' ms',
            ],
            [
              'Average receipt latency',
              result.averageProcessingMs === null
                ? '尚無測量'
                : Math.round(result.averageProcessingMs) + ' ms',
            ],
            ['Pending deliveries', String(result.pending)],
            ['Measured attempts', String(result.deliveryAttempts.attempts)],
            ['Delivery errors', String(result.deliveryAttempts.errors)],
            [
              'Observed attempt error rate',
              result.deliveryAttempts.errorRate === null
                ? '尚無測量'
                : (result.deliveryAttempts.errorRate * 100).toFixed(1) + '%',
            ],
            [
              'Mean attempt duration',
              result.deliveryAttempts.averageMs === null
                ? '尚無測量'
                : Math.round(result.deliveryAttempts.averageMs) + ' ms',
            ],
          ].map(([label, value]) => (
            <div key={label} className="ui-panel">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-1 break-words text-xl font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="grid gap-3 lg:grid-cols-2">
          <Series
            title="Daily queue delay"
            rows={result.daily.map((d) => ({
              day: d.day,
              value: d.averageQueueMs === null ? null : Math.round(d.averageQueueMs),
            }))}
            unit="ms"
          />
          <Series
            title="Daily receipt latency"
            rows={result.daily.map((d) => ({
              day: d.day,
              value: d.averageProcessingMs === null ? null : Math.round(d.averageProcessingMs),
            }))}
            unit="ms"
          />
        </div>
        <p className="text-xs text-muted-foreground">
          {m.delivery_error_rate_scope()}
          {result.attemptsLimited ? m.attempt_limit() : ''}
          {result.limited ? m.run_candidate_limit() : ''}
        </p>
      </section>
    )
  return (
    <section className="grid gap-3">
      <h3 className="font-semibold">Internal workflow usage</h3>
      <p className="text-sm text-muted-foreground">
        {m.recent_saved_issue_close_runs()}
        {m.delivery_counts({ count: result.count, pending: result.pending })}
      </p>
      <dl className="grid grid-cols-2 gap-2">
        <div className="ui-panel">
          <dt className="text-xs text-muted-foreground">Observed attempts</dt>
          <dd className="text-xl font-semibold">{result.deliveryAttempts.attempts}</dd>
        </div>
        <div className="ui-panel">
          <dt className="text-xs text-muted-foreground">Total observed attempt duration</dt>
          <dd className="text-xl font-semibold">
            {Math.round(result.deliveryAttempts.totalMs)} ms
          </dd>
        </div>
      </dl>
      <Series
        title="Recorded runs by trigger date"
        rows={result.daily.map((d) => ({ day: d.day, value: d.count }))}
      />
      <p className="text-xs text-muted-foreground">
        {m.workflow_usage_description()}
        {result.limited ? m.run_candidate_limit() : ''}
      </p>
    </section>
  )
}
