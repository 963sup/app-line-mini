import * as m from '@/app/i18n/generated/messages.js'
import { InsightChart, type InsightUnit } from './insight-chart'
import { formatNumber } from '@/app/i18n/formatting'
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
  unit = 'count',
  kind = 'area',
}: {
  title: string
  rows: readonly Row[]
  unit?: InsightUnit
  kind?: 'area' | 'bar' | 'line'
}) {
  return (
    <InsightChart
      title={title}
      rows={rows}
      series={[{ key: 'value', label: title, unit, tone: 'blue' }]}
      kind={kind}
    />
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
            title={m.insight_contribution_activity()}
            rows={result.daily.map((d) => ({ day: d.day, value: d.discussions + d.comments }))}
          />
          <Series
            title={m.insight_discussions_views()}
            rows={result.traffic.map((d) => ({ day: d.day, value: d.discussions }))}
          />
          <Series
            title={m.insight_daily_contributors()}
            rows={result.daily.map((d) => ({ day: d.day, value: d.contributors }))}
            unit="people"
          />
          <Series
            title={m.insight_new_contributors()}
            rows={result.daily.map((d) => ({ day: d.day, value: d.first }))}
            unit="people"
          />
        </div>
        <p className="text-xs text-muted-foreground">{m.traffic_coverage()}</p>
      </section>
    )
  if (result.section === 'traffic')
    return (
      <section className="grid gap-3">
        <p className="text-sm text-muted-foreground">{m.traffic_observation_scope()}</p>
        <InsightChart
          title={m.insight_traffic_trend()}
          kind="line"
          rows={result.daily.map((d) => ({ day: d.day, views: d.views, visitors: d.unique }))}
          series={[
            { key: 'views', label: m.insight_views(), unit: 'count', tone: 'blue' },
            {
              key: 'visitors',
              label: m.insight_unique_visitors(),
              unit: 'people',
              tone: 'green',
            },
          ]}
        />
        <article className="grid gap-2 ui-panel">
          <h3 className="font-semibold">{m.insight_popular_content()}</h3>
          {result.sections.length ? (
            <ol className="divide-y">
              {result.sections.map((row) => (
                <li key={row.section} className="flex justify-between gap-2 py-2 text-sm">
                  <span>{trafficSectionLabel(row.section)}</span>
                  <span>{formatNumber(row.count)}</span>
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
                  <span className="text-xs text-muted-foreground">{m.insight_blocks()}</span>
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
          {list(m.insight_dependencies(), result.dependencies)}
          {list(m.insight_dependents(), result.dependents)}
        </div>
      </section>
    )
  }
  if (performance)
    return (
      <section className="grid gap-3">
        <h3 className="font-semibold">{m.insight_workflow_performance()}</h3>
        <p className="text-sm text-muted-foreground">{m.issue_closed_subscription_latency()}</p>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {[
            [m.insight_measured_runs(), formatNumber(result.measured)],
            [
              m.insight_average_queue(),
              result.averageQueueMs === null
                ? m.insight_no_measurement()
                : formatNumber(Math.round(result.averageQueueMs)) + ' ms',
            ],
            [
              m.insight_average_receipt(),
              result.averageProcessingMs === null
                ? m.insight_no_measurement()
                : formatNumber(Math.round(result.averageProcessingMs)) + ' ms',
            ],
            [m.insight_pending(), formatNumber(result.pending)],
            [m.insight_measured_attempts(), formatNumber(result.deliveryAttempts.attempts)],
            [m.insight_errors(), formatNumber(result.deliveryAttempts.errors)],
            [
              m.insight_error_rate(),
              result.deliveryAttempts.errorRate === null
                ? m.insight_no_measurement()
                : formatNumber(result.deliveryAttempts.errorRate, {
                    style: 'percent',
                    maximumFractionDigits: 1,
                  }),
            ],
            [
              m.insight_attempt_duration(),
              result.deliveryAttempts.averageMs === null
                ? m.insight_no_measurement()
                : formatNumber(Math.round(result.deliveryAttempts.averageMs)) + ' ms',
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
            title={m.insight_daily_queue()}
            kind="line"
            rows={result.daily.map((d) => ({
              day: d.day,
              value: d.averageQueueMs === null ? null : Math.round(d.averageQueueMs),
            }))}
            unit="ms"
          />
          <Series
            title={m.insight_daily_receipt()}
            kind="line"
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
      <h3 className="font-semibold">{m.insight_workflow_usage()}</h3>
      <p className="text-sm text-muted-foreground">
        {m.recent_saved_issue_close_runs()}
        {m.delivery_counts({ count: result.count, pending: result.pending })}
      </p>
      <dl className="grid grid-cols-2 gap-2">
        <div className="ui-panel">
          <dt className="text-xs text-muted-foreground">{m.insight_attempts()}</dt>
          <dd className="text-xl font-semibold">
            {formatNumber(result.deliveryAttempts.attempts)}
          </dd>
        </div>
        <div className="ui-panel">
          <dt className="text-xs text-muted-foreground">{m.insight_total_duration()}</dt>
          <dd className="text-xl font-semibold">
            {formatNumber(Math.round(result.deliveryAttempts.totalMs))} ms
          </dd>
        </div>
      </dl>
      <Series
        title={m.insight_runs_by_date()}
        kind="bar"
        rows={result.daily.map((d) => ({ day: d.day, value: d.count }))}
      />
      <p className="text-xs text-muted-foreground">
        {m.workflow_usage_description()}
        {result.limited ? m.run_candidate_limit() : ''}
      </p>
    </section>
  )
}

function trafficSectionLabel(
  section: import('../../../../contexts/repository/contracts/client.ts').TrafficSection,
) {
  const labels = {
    content: m.content,
    issues: m.issues_nav,
    pulls: m.pull_requests_nav,
    discussions: m.discussions,
    contracts: m.contracts_nav,
    actions: m.actions_nav,
    projects: m.projects_nav,
    wiki: m.wiki_nav,
    insights: m.insights_nav,
    settings: m.settings,
    other: m.insight_other,
  }
  return labels[section]()
}
