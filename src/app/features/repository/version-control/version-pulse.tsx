import { useQuery } from '@tanstack/react-query'
import {
  summarizeVersionPulse,
  type VersionScope,
} from '../../../../contexts/repository/contracts/client.ts'
import { versionOptions } from './version-queries'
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
  if (query.isPending) return <p role="status">載入版本活動…</p>
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  const view = query.data
  if (!view.defaultBranch)
    return <p className="text-sm text-muted-foreground">尚未初始化版本化資料。</p>
  const stats = summarizeVersionPulse(
    view.commits,
    view.pulls.map((p) => p.request),
    scope.repositoryId,
    { from, until },
  )
  return (
    <section aria-label="版本活動摘要" className="grid gap-3 rounded-lg border p-4">
      <h3 className="font-semibold">版本活動摘要</h3>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          ['Commits', stats.commits],
          ['Commit contributors', stats.contributors],
          ['Opened pull requests', stats.opened],
          ['Merged pull requests', stats.merged],
          ['Closed without merge', stats.closed],
        ].map(([label, count]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-xl font-semibold tabular-nums">{count}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted-foreground">
        統計本庫建立的提交（所有分支、不重複計入複製的歷史）及目前可讀的 PR；與 Issue
        活動分別查詢，不代表完整歷史。
      </p>
    </section>
  )
}
