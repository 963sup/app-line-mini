import * as m from '@/app/i18n/generated/messages.js'
import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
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
  if (!head)
    return (
      <p className="text-sm text-muted-foreground">
        {m.versions_not_initialized()}
        {renderRepository(scope.ownerId, scope.repositoryId, 'Versions')}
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
          <h3 className="font-semibold">Commit contributors</h3>
          {!stats.authors.length && (
            <p className="text-sm text-muted-foreground">{m.no_commits_in_period()}</p>
          )}
          <ol className="grid gap-3 sm:grid-cols-2">
            {stats.authors.map((author) => (
              <li key={author.id} className="grid min-w-0 gap-2 ui-panel">
                <div className="break-all font-medium">
                  {renderPerson(author.id, author.id)} · {author.count} commits
                </div>
                <p className="text-xs text-muted-foreground">
                  {m.version_document_counts({
                    added: author.added,
                    modified: author.modified,
                    removed: author.removed,
                  })}
                </p>
                <WeeklyBars weeks={author.weeks} frequency={false} compact />
              </li>
            ))}
          </ol>
        </>
      )}
      {section === 'commits' && (
        <>
          <p className="text-sm font-medium">{total} commits</p>
          <WeeklyBars weeks={stats.weeks} frequency={false} />
          <h3 className="font-semibold">Daily commit activity</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr>
                  <th className="p-1">{m.utc_week_start()}</th>
                  {['日', '一', '二', '三', '四', '五', '六'].map((day) => (
                    <th key={day} className="p-1 text-center">
                      {day}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {stats.weeks.map((w) => (
                  <tr key={w.week} className="border-t">
                    <td className="whitespace-nowrap p-1">{date(w.week)}</td>
                    {w.days.map((n, i) => {
                      const start = w.week + i * 86_400_000
                      const covered = start + 86_400_000 > stats.from && start < stats.until
                      return (
                        <td key={i} className="p-1 text-center" title={date(start)}>
                          {covered ? n : '—'}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {section === 'frequency' && <WeeklyBars weeks={stats.weeks} frequency />}
      {(section === 'network' || section === 'forks') && view.upstream && (
        <p>
          Fork of {renderRepository(view.upstream.ownerId, view.upstream.repositoryId, 'upstream')}
        </p>
      )}
      {section === 'network' && <VersionNetwork view={view} />}
      {section === 'forks' && (
        <>
          <p className="text-sm text-muted-foreground">{m.direct_forks_description()}</p>
          {view.forks.length ? (
            <ul className="resource-list">
              {view.forks.map((fork) => (
                <li key={fork.repositoryId} className="grid gap-1 resource-list-row">
                  <div className="break-words font-medium">
                    {renderRepository(fork.ownerId, fork.repositoryId, fork.name)}
                  </div>
                  <p className="break-all text-xs text-muted-foreground">Owner: {fork.ownerId}</p>
                  <p className="text-xs text-muted-foreground">
                    {m.fork_dates({ created: date(fork.createdAt), updated: date(fork.updatedAt) })}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p>{m.no_readable_forks()}</p>
          )}
        </>
      )}
      {renderRepository(scope.ownerId, scope.repositoryId, 'Open version workspace')}
    </section>
  )
}

/** Accessible horizontal chart with a shared scale and explicit document-level units. */
function WeeklyBars({
  weeks,
  frequency,
  compact = false,
}: {
  weeks: VersionWeek[]
  frequency: boolean
  compact?: boolean
}) {
  const max = Math.max(
    1,
    ...weeks.map((w) => (frequency ? w.added + w.modified + w.removed : w.count)),
  )
  return (
    <div className="grid min-w-0 gap-2">
      {!compact && (
        <>
          <h3 className="font-semibold">
            {frequency ? 'Weekly document changes' : 'Weekly commits'}
          </h3>
          <p className="text-xs text-muted-foreground">
            {m.utc_sunday_grouping()}
            {frequency ? m.document_count_units() : m.commit_count_units()} {m.partial_weeks()}
          </p>
        </>
      )}
      {frequency && (
        <p className="flex flex-wrap gap-3 text-xs">
          <span className="text-emerald-700 dark:text-emerald-400">{m.diff_added()}</span>
          <span className="text-amber-700 dark:text-amber-400">{m.diff_modified()}</span>
          <span className="text-rose-700 dark:text-rose-400">{m.diff_removed()}</span>
        </p>
      )}
      {!weeks.length && (
        <p className="text-sm text-muted-foreground">{m.no_version_data_in_period()}</p>
      )}
      <ol
        aria-label={frequency ? m.weekly_document_changes() : m.weekly_commits()}
        className="grid gap-1"
      >
        {weeks.map((w) => (
          <li
            key={w.week}
            className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 text-xs"
          >
            <span>{date(w.week)}</span>
            <div aria-hidden="true" className="flex h-3 overflow-hidden rounded bg-muted">
              {frequency ? (
                [w.added, w.modified, w.removed].map((n, i) => (
                  <span
                    key={i}
                    className={['bg-emerald-600', 'bg-amber-500', 'bg-rose-600'][i]}
                    style={{ width: (n / max) * 100 + '%' }}
                  />
                ))
              ) : (
                <span className="bg-primary" style={{ width: (w.count / max) * 100 + '%' }} />
              )}
            </div>
            <span className="tabular-nums">
              {frequency ? `+${w.added} · ~${w.modified} · −${w.removed}` : w.count}
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}
