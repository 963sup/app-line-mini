import * as m from '@/app/i18n/generated/messages.js'
import { useQuery } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { InsightChart } from '../insights/insight-chart'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { Input } from '@/shadcn/components/ui/input'
import { formatDate, formatNumber } from '@/app/i18n/formatting'
import {
  summarizeVersionHistory,
  versionWindow,
  type VersionScope,
  type VersionWeek,
} from '../../../../contexts/repository/contracts/client.ts'
import { versionOptions } from './version-queries'
import { VersionNetwork } from './version-network'
import { Button } from '@/shadcn/components/ui/button'
import { failureText } from '@/app/feedback/failure-text'

const date = (at: number) => new Date(at).toISOString().slice(0, 10)

/** Uses the same authorized version projection as the workspace; no derived write model. */
/** Displays fork and other insight rows using the shared resource-list presentation. */
export function RepositoryVersionInsights({
  scope,
  section,
  renderRepository,
  renderPerson,
  weeks = 52,
  periodLinks,
}: {
  scope: VersionScope
  section: string
  renderRepository: (ownerId: string, repositoryId: string, label: string) => ReactNode
  renderPerson: (uid: string, name: string) => ReactNode
  weeks?: 4 | 12 | 52
  periodLinks?: ReactNode
}) {
  const query = useQuery(versionOptions(scope))
  if (query.isPending) return <p role="status">{m.loading_version_history()}</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          {m.retry()}
        </Button>
      </p>
    )
  const view = query.data
  const head = view.branches.find((branch) => branch.name === view.defaultBranch)
  if (!head?.headCommitId)
    return (
      <p className="text-sm text-muted-foreground">
        {m.no_commits_yet()}
        {renderRepository(scope.ownerId, scope.repositoryId, m.insight_version_history())}
      </p>
    )
  // Use the last successful read time, not a continually moving clock during render.
  const stats = summarizeVersionHistory(
    view.commits,
    head.headCommitId,
    versionWindow(weeks, view.observedAt),
  )
  if (!stats) return <p role="alert">{m.incomplete_version_history()}</p>
  const isTimeSeries = ['contributors', 'commits', 'frequency'].includes(section)
  const total = stats.weeks.reduce((sum, w) => sum + w.count, 0)
  return (
    <section className="grid min-w-0 gap-4">
      {isTimeSeries && (
        <>
          <p className="text-sm text-muted-foreground">
            {m.versioned_branch({ branch: view.defaultBranch ?? '' })} {m.reachable_history()}
          </p>
          <nav aria-label={m.version_statistics_period()} className="flex flex-wrap gap-2">
            {periodLinks}
          </nav>
          <p className="text-xs text-muted-foreground">
            {m.version_coverage_period({
              coverage: date(stats.coverageStart),
              from: date(stats.from),
              until: date(stats.until - 1),
            })}
          </p>
        </>
      )}
      {section === 'contributors' && (
        <>
          <h3 className="font-semibold">{m.insight_commit_contributors()}</h3>
          <InsightChart
            title={m.weekly_commits()}
            rows={weeklyRows(stats.weeks)}
            series={[commitSeries()]}
            kind="area"
          />
          {!stats.authors.length && (
            <p className="text-sm text-muted-foreground">{m.no_commits_in_period()}</p>
          )}
          <ol className="grid gap-3 sm:grid-cols-2">
            {stats.authors.map((author) => (
              <li key={author.id} className="grid min-w-0 gap-2 ui-panel">
                <div className="break-all font-medium">
                  {renderPerson(author.id, author.id)} ·{' '}
                  {m.insight_total_commits({ count: formatNumber(author.count) })}
                </div>
                <p className="text-xs text-muted-foreground">
                  {m.version_document_counts({
                    added: author.added,
                    modified: author.modified,
                    removed: author.removed,
                  })}
                </p>
                <InsightChart
                  title={m.insight_author_weekly({ name: author.id })}
                  rows={weeklyRows(author.weeks)}
                  series={[commitSeries()]}
                  compact
                  kind="area"
                />
              </li>
            ))}
          </ol>
        </>
      )}
      {section === 'commits' && (
        <>
          <p className="text-lg font-semibold tabular-nums">
            {m.insight_total_commits({ count: formatNumber(total) })}
          </p>
          <CommitActivity
            key={JSON.stringify([scope.subject, scope.ownerId, scope.repositoryId, weeks])}
            weeks={stats.weeks}
            from={stats.from}
            until={stats.until}
          />
        </>
      )}
      {section === 'frequency' && (
        <>
          <InsightChart
            title={m.weekly_document_changes()}
            rows={stats.weeks.map((w) => ({
              day: date(w.week),
              added: w.added,
              modified: w.modified,
              removed: -w.removed,
            }))}
            diverging
            series={[
              {
                key: 'added',
                label: m.insight_added(),
                tone: 'green',
                unit: 'documents',
              },
              {
                key: 'modified',
                label: m.insight_modified(),
                tone: 'amber',
                unit: 'documents',
              },
              {
                key: 'removed',
                label: m.insight_removed(),
                tone: 'red',
                unit: 'documents',
                magnitude: true,
              },
            ]}
          />
          <p className="text-xs text-muted-foreground">
            {m.document_count_units()} {m.insight_negative_note()} {m.partial_weeks()}
          </p>
        </>
      )}
      {(section === 'network' || section === 'forks') && view.upstream && (
        <p>
          {m.insight_fork_of()}{' '}
          {renderRepository(
            view.upstream.ownerId,
            view.upstream.repositoryId,
            m.insight_upstream(),
          )}
        </p>
      )}
      {section === 'network' && <VersionNetwork key={JSON.stringify(scope)} view={view} />}
      {section === 'forks' && (
        <ForkList
          key={JSON.stringify(scope)}
          forks={view.forks}
          renderRepository={renderRepository}
        />
      )}
      {renderRepository(scope.ownerId, scope.repositoryId, m.insight_version_history())}
    </section>
  )
}

function weeklyRows(weeks: readonly VersionWeek[]) {
  return weeks.map((w) => ({ day: date(w.week), count: w.count }))
}

function commitSeries() {
  return {
    key: 'count',
    label: m.commits_nav(),
    tone: 'blue' as const,
    unit: 'commits' as const,
  }
}

/** Select a UTC week in either the chart or the native keyboard-accessible selector.
 * Days outside the measured interval remain null, including the incomplete current week.
 */
function CommitActivity({
  weeks,
  from,
  until,
}: {
  weeks: readonly VersionWeek[]
  from: number
  until: number
}) {
  const [selected, setSelected] = useState<string>()
  const week = weeks.find((w) => date(w.week) === selected) ?? weeks.at(-1)
  return (
    <>
      <InsightChart
        title={m.weekly_commits()}
        rows={weeklyRows(weeks)}
        series={[commitSeries()]}
        selected={week && date(week.week)}
        onSelect={setSelected}
      />
      <p className="text-xs text-muted-foreground">
        {m.utc_sunday_grouping()} {m.commit_count_units()} {m.partial_weeks()}
      </p>
      {week && (
        <>
          <label className="flex flex-wrap items-center gap-2 text-sm">
            {m.insight_selected_week()}
            <NativeSelect
              value={date(week.week)}
              onChange={(event) => setSelected(event.currentTarget.value)}
            >
              {weeks.map((w) => (
                <NativeSelectOption key={w.week} value={date(w.week)}>
                  {formatDate(w.week, { dateStyle: 'medium', timeZone: 'UTC' })}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
          <p className="text-sm tabular-nums">
            {m.insight_selected_week_summary({
              week: formatDate(week.week, { dateStyle: 'medium', timeZone: 'UTC' }),
              count: formatNumber(week.count),
            })}
          </p>
          <InsightChart
            title={m.insight_weekday_activity()}
            rows={week.days.map((n, index) => {
              const start = week.week + index * 86_400_000
              return {
                day: date(start),
                count: start + 86_400_000 > from && start < until ? n : null,
              }
            })}
            series={[commitSeries()]}
          />
        </>
      )}
    </>
  )
}

function ForkList({
  forks,
  renderRepository,
}: {
  forks: import('../../../../contexts/repository/contracts/client.ts').VersionView['forks']
  renderRepository: (ownerId: string, repositoryId: string, label: string) => ReactNode
}) {
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('updated')
  const visible = [...forks]
    .filter((fork) => fork.name.toLowerCase().includes(search.trim().toLowerCase()))
    .sort(
      (a, b) =>
        (sort === 'created' ? a.createdAt - b.createdAt : b.updatedAt - a.updatedAt) ||
        a.repositoryId.localeCompare(b.repositoryId),
    )
  return (
    <>
      <p className="text-sm text-muted-foreground">{m.direct_forks_description()}</p>
      {forks.length > 0 && (
        <div className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1 text-sm">
            {m.insight_search_forks()}
            <Input value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          <label className="grid gap-1 text-sm">
            {m.insight_fork_sort()}
            <NativeSelect value={sort} onChange={(event) => setSort(event.target.value)}>
              <NativeSelectOption value="updated">
                {m.insight_recently_updated()}
              </NativeSelectOption>
              <NativeSelectOption value="created">{m.insight_oldest_created()}</NativeSelectOption>
            </NativeSelect>
          </label>
        </div>
      )}
      {visible.length ? (
        <ul className="resource-list">
          {visible.map((fork) => (
            <li key={fork.repositoryId} className="grid gap-1 resource-list-row">
              <div className="break-words font-medium">
                {renderRepository(fork.ownerId, fork.repositoryId, fork.name)}
              </div>
              <p className="break-all text-xs text-muted-foreground">
                {m.owner_nav()}: {fork.ownerId}
              </p>
              <p className="text-xs text-muted-foreground">
                {m.fork_dates({ created: date(fork.createdAt), updated: date(fork.updatedAt) })}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p>{forks.length ? m.insight_forks_empty_filter() : m.no_readable_forks()}</p>
      )}
    </>
  )
}
