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
  if (query.isPending) return <p role="status">載入版本歷史…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          重試
        </Button>
      </p>
    )
  const view = query.data
  const head = view.branches.find((branch) => branch.name === view.defaultBranch)
  if (!head)
    return (
      <p className="text-sm text-muted-foreground">
        尚未初始化版本化資料。{renderRepository(scope.ownerId, scope.repositoryId, 'Versions')}
      </p>
    )
  // Use the last successful read time, not a continually moving clock during render.
  const stats = summarizeVersionHistory(
    view.commits,
    head.headCommitId,
    versionWindow(weeks, view.observedAt),
  )
  if (!stats) return <p role="alert">版本歷史不完整。</p>
  const isTimeSeries = ['contributors', 'commits', 'frequency'].includes(section)
  const total = stats.weeks.reduce((sum, w) => sum + w.count, 0)
  return (
    <section className="grid min-w-0 gap-4">
      {isTimeSeries && (
        <>
          <p className="text-sm text-muted-foreground">
            版本化資料 · {view.defaultBranch}{' '}
            可達歷史（含已接受的衍生歷史）。只計已保存的版本，不推測初始化前活動。
          </p>
          <nav aria-label="版本統計期間" className="flex flex-wrap gap-2">
            {periodLinks}
          </nav>
          <p className="text-xs text-muted-foreground">
            資料最早自 {date(stats.coverageStart)}；選取期間 {date(stats.from)} 至{' '}
            {date(stats.until - 1)}（UTC）。
          </p>
        </>
      )}
      {section === 'contributors' && (
        <>
          <h3 className="font-semibold">Commit contributors</h3>
          {!stats.authors.length && (
            <p className="text-sm text-muted-foreground">此期間沒有提交。</p>
          )}
          <ol className="grid gap-3 sm:grid-cols-2">
            {stats.authors.map((author) => (
              <li key={author.id} className="grid min-w-0 gap-2 ui-panel">
                <div className="break-all font-medium">
                  {renderPerson(author.id, author.id)} · {author.count} commits
                </div>
                <p className="text-xs text-muted-foreground">
                  文件新增 {author.added} · 修改 {author.modified} · 移除 {author.removed}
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
                  <th className="p-1">UTC 週起始</th>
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
          <p className="text-sm text-muted-foreground">
            直接衍生庫；最多檢查 32 個候選，再依目前讀權過濾。非完整譜系計數。
          </p>
          {view.forks.length ? (
            <ul className="resource-list">
              {view.forks.map((fork) => (
                <li key={fork.repositoryId} className="grid gap-1 resource-list-row">
                  <div className="break-words font-medium">
                    {renderRepository(fork.ownerId, fork.repositoryId, fork.name)}
                  </div>
                  <p className="break-all text-xs text-muted-foreground">Owner: {fork.ownerId}</p>
                  <p className="text-xs text-muted-foreground">
                    建立 {date(fork.createdAt)} · 版本狀態更新 {date(fork.updatedAt)}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p>尚無可讀衍生庫。</p>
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
            UTC 每週日分組；
            {frequency
              ? '單位：文件數（新增／修改／移除），不是程式碼行數。'
              : '單位：提交次數。'}{' '}
            首尾可能為未滿一週。
          </p>
        </>
      )}
      {frequency && (
        <p className="flex flex-wrap gap-3 text-xs">
          <span className="text-emerald-700 dark:text-emerald-400">＋ 新增</span>
          <span className="text-amber-700 dark:text-amber-400">～ 修改</span>
          <span className="text-rose-700 dark:text-rose-400">－ 移除</span>
        </p>
      )}
      {!weeks.length && (
        <p className="text-sm text-muted-foreground">此期間沒有已保存的版本資料。</p>
      )}
      <ol aria-label={frequency ? '每週文件變更' : '每週提交'} className="grid gap-1">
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
