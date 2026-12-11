import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import {
  summarizeVersionHistory,
  type VersionScope,
} from '../../../../contexts/repository/contracts/client.ts'
import { versionOptions } from './version-queries'
import { Button } from '@/shadcn/components/ui/button'
import { failureText } from '@/app/feedback/failure-text'

/** Uses the same authorized version projection as the workspace; no derived write model. */
export function RepositoryVersionInsights({
  scope,
  section,
  renderRepository,
  renderPerson,
}: {
  scope: VersionScope
  section: string
  renderRepository: (ownerId: string, repositoryId: string, label: string) => ReactNode
  renderPerson: (uid: string, name: string) => ReactNode
}) {
  const query = useQuery(versionOptions(scope))
  if (query.isPending) return <p role="status">載入版本歷史…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)} <Button onClick={() => void query.refetch()}>重試</Button>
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
  const stats = summarizeVersionHistory(view.commits, head.headCommitId)
  if (!stats) return <p role="alert">版本歷史不完整。</p>
  return (
    <section className="grid gap-3">
      <p className="text-sm text-muted-foreground">
        版本化資料 · {view.defaultBranch}。只計已保存的版本，不推測初始化前活動。
      </p>
      {section === 'contributors' && (
        <>
          <h3 className="font-semibold">Commit contributors</h3>
          <ul>
            {stats.authors.map((author) => (
              <li key={author.id} className="text-sm">
                {renderPerson(author.id, author.id)} · {author.count} commits
              </li>
            ))}
          </ul>
        </>
      )}
      {section === 'commits' && <WeeklyBars weeks={stats.weeks} frequency={false} />}
      {section === 'frequency' && <WeeklyBars weeks={stats.weeks} frequency />}
      {section === 'network' && (
        <>
          {view.upstream && (
            <p>
              Fork of{' '}
              {renderRepository(view.upstream.ownerId, view.upstream.repositoryId, 'upstream')}
            </p>
          )}
          <ul className="grid gap-2">
            {view.branches.map((branch) => (
              <li className="break-words rounded border p-2 text-sm" key={branch.name}>
                {branch.name} → {branch.headCommitId.slice(0, 8)}
              </li>
            ))}
          </ul>
          <h3 className="font-semibold">Commit ancestry</h3>
          <ol className="grid gap-1 text-sm">
            {[...view.commits].reverse().map((commit) => (
              <li className="break-words border-l pl-2" key={commit.id}>
                {commit.id.slice(0, 8)} ← {commit.parentId?.slice(0, 8) ?? 'root'} ·{' '}
                {commit.message}
              </li>
            ))}
          </ol>
        </>
      )}
      {section === 'forks' && (
        <>
          {view.upstream && (
            <p>
              Fork of{' '}
              {renderRepository(view.upstream.ownerId, view.upstream.repositoryId, 'upstream')}
            </p>
          )}
          <p className="text-sm text-muted-foreground">顯示最多 32 個候選中的可讀衍生庫。</p>
          {view.forks.length ? (
            <ul>
              {view.forks.map((fork) => (
                <li key={fork.repositoryId}>
                  {renderRepository(fork.ownerId, fork.repositoryId, fork.name)}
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

type Week = NonNullable<ReturnType<typeof summarizeVersionHistory>>['weeks'][number]

/** A bounded, accessible weekly bar chart uses document changes, never invented code-line counts. */
function WeeklyBars({ weeks, frequency }: { weeks: Week[]; frequency: boolean }) {
  const max = Math.max(
    1,
    ...weeks.map((w) => (frequency ? w.added + w.modified + w.removed : w.count)),
  )
  return (
    <div className="grid gap-2">
      <h3 className="font-semibold">{frequency ? 'Weekly document changes' : 'Weekly commits'}</h3>
      <p className="text-xs text-muted-foreground">
        UTC 每週日分組；只列有已保存提交的週。
        {frequency ? '單位：文件數（新增／修改／移除），不是程式碼行數。' : '單位：提交次數。'}
      </p>
      <ol className="grid gap-2">
        {weeks.map((w) => (
          <li key={w.week} className="grid gap-1">
            <span className="text-sm">
              {new Date(w.week).toISOString().slice(0, 10)} ·{' '}
              {frequency ? `+${w.added} · ~${w.modified} · −${w.removed}` : `${w.count} commits`}
            </span>
            <div aria-hidden="true" className="flex h-3 overflow-hidden rounded bg-muted">
              {frequency ? (
                <>
                  {[w.added, w.modified, w.removed].map((n, i) => (
                    <span
                      key={i}
                      className={['bg-emerald-600', 'bg-amber-500', 'bg-rose-600'][i]}
                      style={{ width: (n / max) * 100 + '%' }}
                    />
                  ))}
                </>
              ) : (
                <span className="bg-primary" style={{ width: (w.count / max) * 100 + '%' }} />
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
