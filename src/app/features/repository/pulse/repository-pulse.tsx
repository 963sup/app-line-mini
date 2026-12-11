import { lazy, Suspense, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { failureText } from '@/app/feedback/failure-text'
import { readPulse } from '../../../../routes/functions/repository/pulse/read-pulse.functions'

const VersionPulse = lazy(() =>
  import('../version-control/version-pulse').then((module) => ({ default: module.VersionPulse })),
)
const PulseChart = lazy(() => import('./pulse-chart'))

const labels = { completed: '已完成', not_planned: '不計畫處理', duplicate: '重複' }
export function RepositoryPulse({
  subject,
  ownerId,
  repositoryId,
  days,
  periodLinks,
  renderIssue,
}: {
  subject: string
  ownerId: string
  repositoryId: string
  days: 7 | 30
  periodLinks: ReactNode
  renderIssue: (number: number) => ReactNode
}) {
  const query = useQuery({
    queryKey: ['repository.pulse', subject, repositoryId, days],
    queryFn: async ({ signal }) => {
      const result = await readPulse({ data: { subject, repositoryId, days }, signal })
      if (result.status !== 'ok') throw result
      return result.pulse
    },
  })
  const pulse = query.data
  return (
    <section className="grid gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Pulse</h2>
        <nav aria-label="統計期間" className="flex gap-2">
          {periodLinks}
        </nav>
      </header>
      {query.isError ? (
        <p role="alert">{failureText(query.error)}</p>
      ) : !pulse ? (
        <p role="status">載入活動…</p>
      ) : (
        <>
          <section className="grid gap-3 rounded-lg border p-4">
            <h3 className="font-semibold">Issue 活動摘要</h3>
            <p>
              {pulse.daily[0].date} 至 {pulse.daily[pulse.daily.length - 1].date}（UTC）
            </p>
            <p>
              <strong>{pulse.closures} 次關閉</strong> · {pulse.issues} 個不同 Issue
            </p>
            <p>
              {labels.completed} {pulse.reasons.completed} · {labels.not_planned}{' '}
              {pulse.reasons.not_planned} · {labels.duplicate} {pulse.reasons.duplicate}
            </p>
            <p>期間內的儲存庫參與者 · {pulse.participants.join('、') || '尚無紀錄'}</p>
            <p className="text-sm text-muted-foreground">
              僅涵蓋此儲存庫開始記錄關閉事件後的活動。
            </p>
          </section>
          {pulse.daily.length > 0 && (
            <Suspense fallback={<p role="status">載入版本活動…</p>}>
              <VersionPulse
                scope={{ subject, ownerId, repositoryId }}
                from={pulse.from}
                until={pulse.until}
              />
            </Suspense>
          )}
          {pulse.closures === 0 ? (
            <p>此期間尚無 Issue 關閉紀錄。</p>
          ) : (
            <>
              <section>
                <h3 className="font-semibold">每日關閉次數</h3>
                <Suspense fallback={<p role="status">載入圖表…</p>}>
                  <PulseChart key={days} daily={pulse.daily} />
                </Suspense>
              </section>
              <section>
                <h3 className="font-semibold">最近關閉活動</h3>
                <ul className="divide-y">
                  {pulse.recent.map((event) => (
                    <li key={event.id} className="flex flex-wrap justify-between gap-2 py-2">
                      {renderIssue(event.number)}
                      <span>
                        {labels[event.reason]} · {new Date(event.at).toISOString().slice(0, 10)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}
        </>
      )}
    </section>
  )
}
