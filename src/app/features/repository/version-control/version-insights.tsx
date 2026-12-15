import type {
  VersionScope,
  VersionView,
  VersionWeek,
} from '../../../../contexts/repository/contracts/client.ts'
import * as m from '@/app/i18n/generated/messages.js'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { InsightChart } from '../insights/insight-chart'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { Input } from '@/shadcn/components/ui/input'
import { formatDate, formatNumber } from '@/app/i18n/formatting'
import {
  summarizeVersionHistory,
  versionWindow,
} from '../../../../contexts/repository/contracts/client.ts'
import { useSourceUpdates } from '../live'
import type { Source } from '../live'
import { useVersions, versionKey } from './version-queries'
import { Lineage } from './lineage'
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
  selection,
}: {
  scope: VersionScope
  section: string
  renderRepository: (ownerId: string, repositoryId: string, label: string) => ReactNode
  renderPerson: (uid: string, name: string) => ReactNode
  weeks?: 4 | 12 | 52
  periodLinks?: ReactNode
  selection: Selection
}) {
  const [metric, setMetric] = useState<'count' | 'textAdded' | 'textRemoved'>('count')
  const [range, setRange] = useState<[number, number]>()
  const query = useVersions(scope)
  const linked: Array<Source> = []
  if (query.data && (section === 'network' || section === 'forks')) {
    const { forks, upstream } = query.data
    for (const { repositoryId: id } of upstream ? [upstream, ...forks] : forks) {
      linked.push({ channel: 'metadata', id }, { channel: 'versions', id })
    }
  }
  useSourceUpdates(scope.subject, linked, versionKey(scope))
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
  if (section === 'network' || section === 'forks')
    return (
      <section className="grid min-w-0 gap-4">
        {view.upstream && (
          <p>
            {m.insight_fork_of()}{' '}
            {renderRepository(
              view.upstream.ownerId,
              view.upstream.repositoryId,
              m.insight_upstream(),
            )}
          </p>
        )}
        <Lineage
          key={JSON.stringify([scope, section, 'lineage'])}
          scope={scope}
          view={view}
          renderRepository={renderRepository}
          trail={[scope.repositoryId]}
        />
        {section === 'network' && <VersionNetwork key={JSON.stringify(scope)} view={view} />}
        {section === 'forks' && (
          <ForkList
            key={JSON.stringify([scope, weeks])}
            forks={view.forks}
            weeks={weeks}
            observedAt={view.observedAt}
            periodLinks={periodLinks}
            renderRepository={renderRepository}
          />
        )}
        {renderRepository(scope.ownerId, scope.repositoryId, m.insight_version_history())}
      </section>
    )
  const head = view.branches.find((branch) => branch.name === view.defaultBranch)
  if (!head?.headCommitId)
    return (
      <p className="text-sm text-muted-foreground">
        {m.no_commits_yet()}
        {renderRepository(scope.ownerId, scope.repositoryId, m.insight_version_history())}
      </p>
    )
  // Use the last successful read time, not a continually moving clock during render.
  const full = summarizeVersionHistory(
    view.commits,
    head.headCommitId,
    versionWindow(weeks, view.observedAt),
    section === 'frequency' || section === 'contributors',
  )
  if (!full) return <p role="alert">{m.incomplete_version_history()}</p>
  const last = full.weeks.length - 1
  const [start, end] = section === 'contributors' && range && range[1] <= last ? range : [0, last]
  const stats =
    start === 0 && end === last
      ? full
      : summarizeVersionHistory(
          view.commits,
          head.headCommitId,
          {
            from: Math.max(full.from, full.weeks[start].week),
            until: full.weeks[end + 1]?.week ?? full.until,
          },
          true,
        )
  if (!stats) return <p role="alert">{m.incomplete_version_history()}</p>
  const metricLabel =
    metric === 'count'
      ? m.weekly_commits()
      : metric === 'textAdded'
        ? m.line_additions()
        : m.line_deletions()
  const contributionSeries =
    metric === 'count'
      ? commitSeries()
      : {
          key: 'count',
          label: metricLabel,
          unit: 'lines' as const,
          tone: metric === 'textAdded' ? ('green' as const) : ('red' as const),
        }
  function sumLines(rows: Array<VersionWeek>, key: 'textAdded' | 'textRemoved') {
    return rows.some((w) => w[key] === null)
      ? null
      : rows.reduce((sum, w) => sum + (w[key] ?? 0), 0)
  }
  const ranked =
    section === 'contributors'
      ? stats.authors.map((author) => ({
          ...author,
          plus: sumLines(author.weeks, 'textAdded'),
          minus: sumLines(author.weeks, 'textRemoved'),
        }))
      : []
  if (metric !== 'count') {
    const key = metric === 'textAdded' ? 'plus' : 'minus'
    ranked.sort((a, b) => (b[key] ?? -1) - (a[key] ?? -1))
  }
  const selectedWeek =
    stats.weeks.find((w) => date(w.week) === selection.week) ?? stats.weeks.at(-1)
  const total = stats.weeks.reduce((sum, w) => sum + w.count, 0)
  return (
    <section className="grid min-w-0 gap-4">
      <p className="text-sm text-muted-foreground">
        {m.versioned_branch({ branch: view.defaultBranch ?? '' })} {m.reachable_history()}{' '}
        {m.version_exclusions()}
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
      {section === 'contributors' && (
        <>
          <h3 className="font-semibold">{m.insight_commit_contributors()}</h3>
          <label className="grid gap-1 text-sm sm:max-w-xs">
            {m.contribution_metric()}
            <NativeSelect
              value={metric}
              onChange={(e) => setMetric(e.target.value as typeof metric)}
            >
              <NativeSelectOption value="count">{m.commits_nav()}</NativeSelectOption>
              <NativeSelectOption value="textAdded">{m.line_additions()}</NativeSelectOption>
              <NativeSelectOption value="textRemoved">{m.line_deletions()}</NativeSelectOption>
            </NativeSelect>
          </label>
          <InsightChart
            title={metricLabel}
            rows={stats.weeks.map((w) => {
              const lines = stats.lineTotals.get(w.week)
              return {
                day: date(w.week),
                count:
                  metric === 'count'
                    ? w.contributions
                    : lines === null
                      ? null
                      : (lines?.[metric === 'textAdded' ? 'added' : 'removed'] ?? 0),
              }
            })}
            series={[contributionSeries]}
            kind="bar"
          />
          {last > 0 && (
            <fieldset className="grid min-w-0 gap-3 sm:grid-cols-2 ui-panel">
              <legend className="text-sm font-medium">{m.version_contribution_range()}</legend>
              {([0, 1] as const).map((index) => {
                const label = index === 0 ? m.range_start_week() : m.range_end_week()
                const value = index === 0 ? start : end
                const week = date(full.weeks[value].week)
                return (
                  <label key={index} className="grid min-w-0 gap-2 text-sm">
                    {label} · {week}
                    <input
                      type="range"
                      className="w-full min-w-0 accent-blue-600"
                      aria-label={label}
                      aria-valuetext={week}
                      min={0}
                      max={last}
                      value={value}
                      onChange={(event) => {
                        const next = event.currentTarget.valueAsNumber
                        setRange(
                          index === 0 ? [next, Math.max(next, end)] : [Math.min(next, start), next],
                        )
                      }}
                    />
                  </label>
                )
              })}
              <Button
                variant="outline"
                size="sm"
                className="w-fit"
                disabled={start === 0 && end === last}
                onClick={() => setRange(undefined)}
              >
                {m.range_reset()}
              </Button>
            </fieldset>
          )}
          <p className="text-xs text-muted-foreground">
            {metric === 'count' ? m.contribution_scope() : m.lines_rank_scope()}{' '}
            {m.text_change_scope()}
          </p>
          {!stats.authors.length && (
            <p className="text-sm text-muted-foreground">{m.no_commits_in_period()}</p>
          )}
          <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {ranked.slice(0, 100).map((author, index) => (
              <li key={author.id} className="grid min-w-0 gap-2 ui-panel">
                <div className="break-all font-medium">
                  #{index + 1} · {renderPerson(author.id, author.id)} ·{' '}
                  {m.insight_total_commits({ count: formatNumber(author.count) })}
                  <div className="text-sm tabular-nums">
                    <span className="text-emerald-700 dark:text-emerald-400">
                      +{author.plus === null ? '—' : formatNumber(author.plus)}
                    </span>{' '}
                    /{' '}
                    <span className="text-red-700 dark:text-red-400">
                      −{author.minus === null ? '—' : formatNumber(author.minus)}
                    </span>
                  </div>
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
                  rows={author.weeks.map((w) => ({
                    day: date(w.week),
                    count: w[metric] === undefined ? 0 : (w[metric] ?? null),
                  }))}
                  series={[contributionSeries]}
                  compact
                  kind="bar"
                />
                <details>
                  <summary className="cursor-pointer text-sm">{m.version_commit_details()}</summary>
                  <CommitList
                    entries={stats.entries.filter(
                      ({ commit, changes }) =>
                        commit.authorId === author.id &&
                        changes.added + changes.modified + changes.removed > 0,
                    )}
                  />
                </details>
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
            selection={selection}
            entries={stats.entries}
            weeks={stats.weeks}
            from={stats.from}
            until={stats.until}
          />
        </>
      )}
      {section === 'frequency' && (
        <>
          <div className="grid gap-2 ui-panel text-sm">
            <p>{m.version_document_counts(stats.documents)}</p>
            <p>
              {m.data_lines_total()} ·{' '}
              {stats.lines
                ? '+' + formatNumber(stats.lines.added) + ' / −' + formatNumber(stats.lines.removed)
                : '—'}
            </p>
          </div>
          <InsightChart
            selected={selectedWeek && date(selectedWeek.week)}
            onSelect={(day) => selection.select(day)}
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
          <InsightChart
            title={m.weekly_text_changes()}
            diverging
            selected={selectedWeek && date(selectedWeek.week)}
            onSelect={(day) => selection.select(day)}
            rows={stats.weeks.map((w) => {
              const pair = stats.lineTotals.get(w.week)
              return {
                day: date(w.week),
                added: pair === null ? null : (pair?.added ?? 0),
                removed: pair === null ? null : -(pair?.removed ?? 0),
              }
            })}
            series={[
              { key: 'added', label: m.insight_added(), unit: 'lines', tone: 'green' },
              {
                key: 'removed',
                label: m.insight_removed(),
                unit: 'lines',
                tone: 'red',
                magnitude: true,
              },
            ]}
          />
          {selectedWeek && (
            <>
              <WeekPicker weeks={stats.weeks} week={selectedWeek} select={selection.select} />
              <CommitList entries={stats.entries.filter((e) => e.week === selectedWeek.week)} />
            </>
          )}
          <p className="text-xs text-muted-foreground">{m.text_change_scope()}</p>
        </>
      )}
      {renderRepository(scope.ownerId, scope.repositoryId, m.insight_version_history())}
    </section>
  )
}

function weeklyRows(weeks: ReadonlyArray<VersionWeek>) {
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
  selection,
  entries,
  weeks,
  from,
  until,
}: {
  selection: Selection
  entries: Entries
  weeks: ReadonlyArray<VersionWeek>
  from: number
  until: number
}) {
  const week = weeks.find((w) => date(w.week) === selection.week) ?? weeks.at(-1)
  const dates =
    week?.days
      .map((_, i) => week.week + i * 86_400_000)
      .filter((at) => at + 86_400_000 > from && at < until)
      .map(date) ?? []
  const activeDay = dates.find((day) => day === selection.day)
  const weekly = entries.filter((e) => e.week === week?.week)
  return (
    <>
      <InsightChart
        title={m.weekly_commits()}
        rows={weeklyRows(weeks)}
        series={[{ ...commitSeries(), tone: 'green' }]}
        selected={week && date(week.week)}
        onSelect={(day) => selection.select(day)}
      />
      <p className="text-xs text-muted-foreground">
        {m.utc_sunday_grouping()} {m.commit_count_units()} {m.partial_weeks()}
      </p>
      {week && (
        <>
          <WeekPicker weeks={weeks} week={week} select={selection.select} />
          <p className="text-sm tabular-nums">
            {m.insight_selected_week_summary({
              week: formatDate(week.week, { dateStyle: 'medium', timeZone: 'UTC' }),
              count: formatNumber(week.count),
            })}
          </p>
          <InsightChart
            selected={activeDay}
            onSelect={(day) =>
              selection.select(date(week.week), day === activeDay ? undefined : day)
            }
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
          <label className="flex flex-wrap items-center gap-2 text-sm">
            {m.insight_date()}
            <NativeSelect
              value={activeDay ?? ''}
              onChange={(event) =>
                selection.select(date(week.week), event.target.value || undefined)
              }
            >
              <NativeSelectOption value="">{m.version_all_days()}</NativeSelectOption>
              {dates.map((day) => (
                <NativeSelectOption key={day} value={day}>
                  {day}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
          <CommitList
            entries={
              activeDay ? weekly.filter((e) => date(e.commit.committedAt) === activeDay) : weekly
            }
          />
        </>
      )}
    </>
  )
}

type Selection = { week?: string; day?: string; select: (week: string, day?: string) => void }
type Entries = NonNullable<ReturnType<typeof summarizeVersionHistory>>['entries']

function WeekPicker({
  weeks,
  week,
  select,
}: {
  weeks: ReadonlyArray<VersionWeek>
  week: VersionWeek
  select: Selection['select']
}) {
  return (
    <label className="flex flex-wrap items-center gap-2 text-sm">
      {m.insight_selected_week()}
      <NativeSelect value={date(week.week)} onChange={(event) => select(event.currentTarget.value)}>
        {weeks.map((w) => (
          <NativeSelectOption key={w.week} value={date(w.week)}>
            {formatDate(w.week, { dateStyle: 'medium', timeZone: 'UTC' })}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </label>
  )
}

function CommitList({ entries }: { entries: Entries }) {
  return (
    <section className="grid gap-2">
      <h4 className="font-medium">
        {m.version_commit_details()} · {entries.length}
      </h4>
      <ul className="divide-y">
        {entries.map(({ commit, changes }) => (
          <li key={commit.id} className="py-2 text-sm break-all">
            <details>
              <summary className="cursor-pointer">
                {date(commit.committedAt)} · {commit.message} · {commit.id.slice(0, 8)}
              </summary>
              <p>
                {commit.authorId} · {new Date(commit.committedAt).toISOString()}
              </p>
              <code>{commit.id}</code>
              <p>{m.version_document_counts(changes)}</p>
            </details>
          </li>
        ))}
      </ul>
    </section>
  )
}

function ForkList({
  weeks,
  observedAt,
  periodLinks,
  forks,
  renderRepository,
}: {
  weeks: 4 | 12 | 52
  observedAt: number
  periodLinks?: ReactNode
  forks: VersionView['forks']
  renderRepository: (ownerId: string, repositoryId: string, label: string) => ReactNode
}) {
  const [search, setSearch] = useState('')
  const [tree, setTree] = useState(false)
  const [sort, setSort] = useState('updated')
  const [week, setWeek] = useState('')
  const { from, until } = versionWindow(weeks, observedAt)
  const span = 7 * 86400000
  const rows = Array.from({ length: weeks }, (_, i) => ({ day: date(from + i * span), created: 0 }))
  const bucket = (at: number) =>
    at >= from && at < until ? rows[Math.floor((at - from) / span)] : undefined
  const selected = rows.find((row) => row.day === week)
  const matches = forks.filter((fork) =>
    (fork.ownerId + '/' + fork.name).toLowerCase().includes(search.trim().toLowerCase()),
  )
  for (const fork of matches) {
    const row = bucket(fork.createdAt)
    if (row) row.created++
  }
  const visible = matches
    .filter((fork) => !selected || bucket(fork.createdAt) === selected)
    .sort(
      (a, b) =>
        (sort === 'created' ? a.createdAt - b.createdAt : b.updatedAt - a.updatedAt) ||
        a.repositoryId.localeCompare(b.repositoryId),
    )
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{m.direct_forks_description()}</p>
        {forks.length > 0 && (
          <Button variant="outline" size="sm" onClick={() => setTree(!tree)}>
            {tree ? m.fork_list_view() : m.fork_tree_view()}
          </Button>
        )}
      </div>
      {forks.length > 0 && (
        <>
          <nav aria-label={m.version_statistics_period()} className="flex flex-wrap gap-2">
            {periodLinks}
          </nav>
          <InsightChart
            title={m.fork_distribution()}
            rows={rows}
            series={[{ key: 'created', label: m.fork_created(), tone: 'green' }]}
            onSelect={setWeek}
          />
          <div className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1 text-sm">
              {m.fork_week()}
              <NativeSelect value={selected?.day ?? ''} onChange={(e) => setWeek(e.target.value)}>
                <NativeSelectOption value="">{m.fork_all()}</NativeSelectOption>
                {rows.map((row) => (
                  <NativeSelectOption key={row.day} value={row.day}>
                    {row.day} ({row.created})
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </label>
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
                <NativeSelectOption value="created">
                  {m.insight_oldest_created()}
                </NativeSelectOption>
              </NativeSelect>
            </label>
          </div>
        </>
      )}
      {visible.length ? (
        <div>
          {tree && <h3 className="text-sm font-semibold">{m.fork_root()}</h3>}
          <ul className={tree ? 'ms-3 border-s ps-4 divide-y' : 'resource-list'}>
            {visible.map((fork) => (
              <li
                key={fork.repositoryId}
                className={
                  tree
                    ? 'relative grid gap-1 py-2 before:absolute before:top-5 before:-start-4 before:w-3 before:border-t'
                    : 'grid gap-1 resource-list-row'
                }
              >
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
        </div>
      ) : (
        <p>{forks.length ? m.insight_forks_empty_filter() : m.no_readable_forks()}</p>
      )}
    </>
  )
}
