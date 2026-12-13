import * as m from '@/app/i18n/generated/messages.js'
import { useQuery } from '@tanstack/react-query'
import {
  summarizeVersionPulse,
  type VersionScope,
} from '../../../../contexts/repository/contracts/client.ts'
import { versionOptions } from './version-queries'
import { InsightChart } from '../insights/insight-chart'
import { formatNumber } from '@/app/i18n/formatting'
import { failureText } from '@/app/feedback/failure-text'

/** Compose the authorized version projection with the existing issue Pulse period. */
export function VersionPulse({
  scope,
  from,
  until,
}: {
  scope: VersionScope
  from: number
  until: number
}) {
  const query = useQuery(versionOptions(scope))
  if (query.isPending) return <p role="status">{m.loading_version_activity()}</p>
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  const view = query.data
  if (!view.defaultBranch)
    return <p className="text-sm text-muted-foreground">{m.versions_not_initialized()}</p>
  const stats = summarizeVersionPulse(
    view.commits,
    view.pulls.map((p) => p.request),
    scope.repositoryId,
    { from, until },
  )
  const dayMs = 86_400_000
  const coverageStart = Math.min(...view.commits.map((commit) => commit.committedAt))
  const pulls = view.pulls.map((item) => item.request)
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
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          [m.commits_nav(), stats.commits],
          [m.insight_commit_contributors(), stats.contributors],
          [m.insight_opened_pr(), stats.opened],
          [m.insight_merged_pr(), stats.merged],
          [m.insight_closed_pr(), stats.closed],
        ].map(([label, count]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-xl font-semibold tabular-nums">{formatNumber(Number(count))}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted-foreground">{m.version_pulse_description()}</p>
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
    </section>
  )
}
