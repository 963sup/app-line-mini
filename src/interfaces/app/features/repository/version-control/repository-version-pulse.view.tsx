import * as m from '@/interfaces/app/i18n/generated/messages.js'
import type { ReactNode } from 'react'
import { barX, defineChart } from '@tanstack/charts'
import { Chart } from '@tanstack/charts/react'
import { scaleBand } from '@tanstack/charts/scales/band'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import {
  summarizeVersionHistory,
  summarizeVersionPulse,
} from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'
import type { VersionScope } from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'
import { useVersions } from './repository-version-queries.model'
import { InsightChart } from '../insights/repository-insight-chart.view'
import { formatDateTime, formatNumber } from '@/interfaces/app/i18n/i18n-formatting.model'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'

/** Compose the authorized version projection with the existing issue Pulse period. */
export function VersionPulse({
  scope,
  renderPull,
  from,
  until,
}: {
  renderPull: (number: number, title: string) => ReactNode
  scope: VersionScope
  from: number
  until: number
}) {
  const query = useVersions(scope)
  if (query.isPending) return <p role="status">{m.loading_version_activity()}</p>
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  const view = query.data
  if (!view.commits.length)
    return <p className="text-sm text-muted-foreground">{m.no_commits_yet()}</p>
  const pulls = view.pulls.map((item) => item.request)
  const stats = summarizeVersionPulse(view.commits, pulls, scope.repositoryId, { from, until })
  const dayMs = 86_400_000
  const coverageStart = Math.min(...view.commits.map((commit) => commit.committedAt))
  const head = view.branches.find((b) => b.name === view.defaultBranch)?.headCommitId
  const history = head
    ? summarizeVersionHistory(view.commits, head, { from, until }, true)
    : undefined
  const top = history?.authors.slice(0, 15)
  const { activity } = stats
  const labels = {
    opened: m.insight_opened_pr(),
    merged: m.insight_merged_pr(),
    closed: m.insight_closed_pr(),
  }
  const daily = Array.from({ length: Math.ceil((until - from) / dayMs) }, (_, index) => {
    const start = from + index * dayMs
    const end = Math.min(start + dayMs, until, view.observedAt + 1)
    const day = new Date(start).toISOString().slice(0, 10)
    if (end <= start || end <= coverageStart)
      return { day, commits: null, opened: null, merged: null, closed: null }
    const row = summarizeVersionPulse(view.commits, pulls, scope.repositoryId, {
      from: Math.max(start, coverageStart),
      until: end,
    })
    return { day, commits: row.commits, opened: row.opened, merged: row.merged, closed: row.closed }
  })
  return (
    <section aria-label={m.version_activity_summary()} className="grid gap-3 ui-panel-spacious">
      <h3 className="font-semibold">{m.version_activity_summary()}</h3>
      <div className={top?.length ? 'grid items-start gap-3 lg:grid-cols-2' : 'grid'}>
        <div className="grid gap-3 ui-panel">
          {' '}
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              [m.active_pull_total(), new Set(activity.map((e) => e.pull.number)).size],
              [m.commits_nav(), stats.commits],
              [m.insight_commit_contributors(), stats.contributors],
              [m.insight_opened_pr(), stats.opened],
              [m.insight_merged_pr(), stats.merged],
              [m.insight_closed_pr(), stats.closed],
            ].map(([label, count]) => (
              <div key={label}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-xl font-semibold tabular-nums">
                  {formatNumber(Number(count))}
                </dd>
              </div>
            ))}
          </dl>
          {history && (
            <div className="grid gap-1 text-sm">
              <strong>
                {view.defaultBranch} ·{' '}
                {m.insight_total_commits({ count: formatNumber(history.entries.length) })}
              </strong>
              <p>{m.version_document_counts(history.documents)}</p>
              <p>
                {m.data_lines_total()} ·{' '}
                {history.lines
                  ? '+' +
                    formatNumber(history.lines.added) +
                    ' / −' +
                    formatNumber(history.lines.removed)
                  : '—'}
              </p>
            </div>
          )}
          <p className="text-xs text-muted-foreground">{m.version_pulse_description()}</p>
        </div>{' '}
        {top && top.length > 0 && (
          <section className="min-w-0 grid gap-2 ui-panel">
            <h4 className="font-semibold">{m.pulse_top_authors()}</h4>
            <p className="text-xs text-muted-foreground">{m.pulse_author_scope()}</p>
            <Chart
              ariaLabel={m.pulse_top_authors()}
              height={60 + top.length * 28}
              definition={defineChart({
                marks: [
                  barX(top, {
                    y: 'id',
                    x: 'count',
                    fill: 'var(--color-emerald-600)',
                    maxThickness: 18,
                  }),
                ],
                scales: {
                  x: {
                    scale: scaleLinear,
                    grid: true,
                    axis: {
                      ticks: { format: (n) => (Number.isInteger(n) ? formatNumber(n) : '') },
                    },
                  },
                  y: {
                    scale: () => scaleBand().padding(0.25),
                    axis: {
                      ticks: { format: (id) => '#' + (top.findIndex((a) => a.id === id) + 1) },
                    },
                  },
                },
                theme: {
                  foreground: 'var(--foreground)',
                  muted: 'var(--muted-foreground)',
                  grid: 'var(--border)',
                },
              })}
            />
            <ol className="grid gap-1 text-sm">
              {top.map((a, i) => (
                <li key={a.id} className="flex justify-between gap-3">
                  <span className="break-all">
                    #{i + 1} · {a.id}
                  </span>
                  <span className="shrink-0 tabular-nums">
                    {m.insight_total_commits({ count: formatNumber(a.count) })}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>{' '}
      <InsightChart
        title={m.insight_daily_versions()}
        rows={daily}
        series={[
          { key: 'commits', label: m.commits_nav(), tone: 'blue' },
          { key: 'opened', label: m.insight_opened_pr(), tone: 'amber' },
          { key: 'merged', label: m.insight_merged_pr(), tone: 'green' },
          { key: 'closed', label: m.insight_closed_pr(), tone: 'red' },
        ]}
      />
      <p className="text-xs text-muted-foreground">{m.insight_version_series_note()}</p>
      <details>
        <summary className="cursor-pointer font-medium">
          {m.pulse_pr_events()} · {activity.length}
        </summary>
        <ul className="divide-y">
          {activity.map(({ pull: p, kind, at }) => (
            <li
              key={JSON.stringify([p.id, kind, at])}
              className="grid gap-1 py-2 break-words text-sm"
            >
              {renderPull(p.number, p.title)}
              <span className="text-muted-foreground">
                {labels[kind]} ·{' '}
                <time dateTime={new Date(at).toISOString()}>{formatDateTime(at)}</time>
              </span>
            </li>
          ))}
        </ul>
      </details>
    </section>
  )
}
