import type {
  TrafficSection,
  VersionScope,
} from '../../../../contexts/repository/contracts/client.ts'
import { useSourceUpdates } from '../live'
import { repositoryKeys } from '../query-keys'
import * as m from '@/app/i18n/generated/messages.js'
import { InsightChart } from './insight-chart'
import type { InsightUnit } from './insight-chart'
import { formatNumber } from '@/app/i18n/formatting'
import { queryOptions, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { Button } from '@/shadcn/components/ui/button'
import { failureText } from '@/app/feedback/failure-text'
import { run as read } from '../../../../routes/functions/repository/insights/read-source-insights.functions'
import { reviewDependencies } from '../../../../contexts/repository/contracts/client.ts'

type Section = 'community' | 'traffic' | 'dependency' | 'actions'
function sourceInsightOptions(scope: VersionScope, section: Section) {
  return queryOptions({
    queryKey: repositoryKeys.insight(scope.subject, scope.ownerId, scope.repositoryId, section),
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
  kind = 'line',
}: {
  title: string
  rows: ReadonlyArray<Row>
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
  const [direction, setDirection] = useState('all')
  const [trafficDate, setTrafficDate] = useState('')
  const [compare, setCompare] = useState(false)
  const options = sourceInsightOptions(scope, section)
  const query = useQuery(options)
  useSourceUpdates(
    scope.subject,
    section === 'community'
      ? [
          { channel: 'collaboration', id: scope.repositoryId },
          { channel: 'versions', id: scope.repositoryId },
        ]
      : [{ channel: section === 'dependency' ? 'collaboration' : section, id: scope.repositoryId }],
    options.queryKey,
  )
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
          <InsightChart
            title={m.insight_contribution_activity()}
            kind="line"
            rows={result.daily.map((d) => ({
              day: d.day,
              total: d.discussions + d.comments,
              topics: d.discussions,
              replies: d.comments,
            }))}
            series={[
              {
                key: 'total',
                unit: 'count',
                label: m.insight_contribution_activity(),
                tone: 'blue',
              },
              { key: 'topics', unit: 'count', label: m.discussion_series(), tone: 'green' },
              { key: 'replies', unit: 'count', label: m.reply_series(), tone: 'amber' },
            ]}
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
        <div className="grid gap-3 lg:grid-cols-2">
          <InsightChart
            title={m.community_cross()}
            rows={result.activity}
            kind="line"
            series={[
              { key: 'discussion', label: m.insight_contribution_activity(), tone: 'green' },
              { key: 'issues', label: m.community_issues(), tone: 'blue' },
              { key: 'pulls', label: m.community_pr(), tone: 'amber' },
            ]}
          />
          <InsightChart
            title={m.community_people()}
            rows={result.activity}
            kind="line"
            series={[
              { key: 'contributors', label: m.community_daily_all(), unit: 'people', tone: 'blue' },
              { key: 'first', label: m.community_first_all(), unit: 'people', tone: 'green' },
            ]}
          />
        </div>
        <p className="text-xs text-muted-foreground">{m.traffic_coverage()}</p>
      </section>
    )
  if (result.section === 'traffic') {
    const chosen = result.breakdown.find((r) => r.day === trafficDate)
    const observed = result.daily.filter((d) => d.views !== null)
    return (
      <section className="grid gap-3">
        <p className="text-sm text-muted-foreground">{m.traffic_observation_scope()}</p>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <div>
            {m.recorded_views()} ·{' '}
            <strong>
              {observed.length
                ? formatNumber(observed.reduce((n, d) => n + (d.views ?? 0), 0))
                : '—'}
            </strong>{' '}
            · {m.observed_days()} {observed.length}/14
          </div>
          <Button size="sm" variant="outline" onClick={() => setCompare(!compare)}>
            {compare ? m.split_trends() : m.compare_trends()}
          </Button>
        </div>
        {!compare ? (
          <div className="grid gap-3 lg:grid-cols-2">
            <Series
              title={m.insight_views()}
              rows={result.daily.map((d) => ({ day: d.day, value: d.views }))}
            />
            <InsightChart
              title={m.insight_unique_visitors()}
              kind="line"
              rows={result.daily.map((d) => ({ day: d.day, value: d.unique }))}
              series={[
                { key: 'value', label: m.insight_unique_visitors(), tone: 'green', unit: 'people' },
              ]}
            />
          </div>
        ) : (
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
        )}
        <div className="grid items-start gap-3 lg:grid-cols-2">
          <label className="flex flex-wrap items-center gap-2 lg:col-span-2">
            {m.traffic_table_date()}
            <select
              className="rounded border bg-background p-2"
              value={chosen?.day ?? ''}
              onChange={(e) => setTrafficDate(e.target.value)}
            >
              <option value="">{m.all()}</option>
              {result.breakdown.map((r) => (
                <option key={r.day}>{r.day}</option>
              ))}
            </select>
          </label>
          <TrafficTable
            title={m.traffic_sources()}
            rows={(chosen?.sources ?? result.sources).map((row) => ({
              unique: 'unique' in row ? Number(row.unique) : undefined,
              label: {
                github: 'GitHub',
                line: 'LINE',
                internal: m.traffic_internal(),
                external: m.traffic_external(),
                unknown: m.traffic_unknown(),
              }[row.source],
              count: row.count,
            }))}
          />
          <TrafficTable
            title={m.insight_popular_content()}
            rows={(chosen?.sections ?? result.sections).map((row) => ({
              unique: 'unique' in row ? Number(row.unique) : undefined,
              label: trafficSectionLabel(row.section),
              count: row.count,
            }))}
          />
        </div>
        <p className="text-xs text-muted-foreground">
          {m.uncollected_day_note()}
          {result.daily.some((d) => d.limited)
            ? m.daily_traffic_cap_reached()
            : m.daily_observation_cap()}
        </p>
      </section>
    )
  }
  if (result.section === 'dependency') {
    const checks = reviewDependencies([...result.dependencies, ...result.dependents])

    function list(title: string, edges: Array<Edge>) {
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
        <div className="flex flex-wrap gap-2">
          {[
            ['all', m.all()],
            ['review', m.dep_review()],
            ['in', m.insight_dependencies()],
            ['out', m.insight_dependents()],
          ].map(([key, label]) => (
            <Button
              key={key}
              size="sm"
              variant={direction === key ? 'secondary' : 'outline'}
              aria-pressed={direction === key}
              onClick={() => setDirection(key)}
            >
              {label}
            </Button>
          ))}
        </div>
        <div className={direction === 'all' ? 'grid gap-3 lg:grid-cols-2' : 'grid gap-3'}>
          {direction === 'review' && (
            <>
              <p className="text-sm">{m.dep_note()}</p>
              {list(
                m.dep_open(),
                checks.filter((x) => x.blocked).map((x) => x.edge),
              )}
              {list(
                m.dep_cycle(),
                checks.filter((x) => x.cycle).map((x) => x.edge),
              )}
            </>
          )}
          {direction !== 'review' &&
            direction !== 'out' &&
            list(m.insight_dependencies(), result.dependencies)}
          {direction !== 'review' &&
            direction !== 'in' &&
            list(m.insight_dependents(), result.dependents)}
        </div>
      </section>
    )
  }
  if (performance)
    return (
      <section className="grid gap-3">
        <h3 className="font-semibold">{m.insight_workflow_performance()}</h3>
        <p className="text-sm text-muted-foreground">{m.issue_closed_subscription_latency()}</p>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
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
            [m.delivery_success_total(), formatNumber(result.deliveryAttempts.successes)],
            [m.delivery_error_time(), formatNumber(result.deliveryAttempts.errorMs) + ' ms'],
            [m.delivery_measured_total(), formatNumber(result.deliveryAttempts.measured)],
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
      <dl className="grid gap-2 sm:grid-cols-3">
        <div className="ui-panel">
          <dt className="text-xs text-muted-foreground">{m.saved_run_count()}</dt>
          <dd className="text-xl font-semibold">{formatNumber(result.count)}</dd>
        </div>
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

function trafficSectionLabel(section: TrafficSection) {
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

function TrafficTable({
  title,
  rows,
}: {
  title: string
  rows: Array<{ label: string; count: number; unique?: number }>
}) {
  return (
    <article className="grid gap-2 ui-panel min-w-0">
      <h3 className="font-semibold">{title}</h3>
      {rows.length ? (
        <table aria-label={title} className="w-full text-sm">
          <thead className="bg-muted">
            <tr>
              <th scope="col" className="p-2 text-start">
                {title}
              </th>
              <th scope="col" className="p-2 text-end">
                {m.insight_views()}
              </th>
              {rows[0].unique !== undefined && (
                <th scope="col" className="p-2 text-end">
                  {m.insight_unique_visitors()}
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ label, count, unique }) => (
              <tr key={label} className="border-b">
                <th scope="row" className="p-2 text-start font-normal">
                  {label}
                </th>
                <td className="p-2 text-end tabular-nums">{formatNumber(count)}</td>
                {unique !== undefined && <td className="p-2 text-end">{formatNumber(unique)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p>{m.no_traffic_observations()}</p>
      )}
    </article>
  )
}
