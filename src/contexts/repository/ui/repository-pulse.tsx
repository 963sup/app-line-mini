import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { failureText } from '../../../integrations/http/failure-text'
import { readPulse } from '../adapters/in/read-pulse.functions'

const labels = { completed: '已完成', not_planned: '不計畫處理', duplicate: '重複' }
export function RepositoryPulse({
  subject,
  ownerId,
  repositoryId,
  days,
}: {
  subject: string
  ownerId: string
  repositoryId: string
  days: 7 | 30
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
        <h2 className="text-xl font-semibold">Pulse</h2>
        <nav aria-label="統計期間" className="flex gap-2">
          {([7, 30] as const).map((period) => (
            <Link
              key={period}
              to="/repositories/$ownerId/$repositoryId/pulse"
              params={{ ownerId, repositoryId }}
              search={{ days: period }}
              aria-current={days === period ? 'true' : undefined}
              className={
                days === period
                  ? 'rounded border bg-muted px-3 py-1 font-semibold'
                  : 'rounded border px-3 py-1'
              }
            >
              近 {period} 天
            </Link>
          ))}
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
            <p className="text-sm text-muted-foreground">
              僅涵蓋此儲存庫開始記錄關閉事件後的活動。
            </p>
          </section>
          {pulse.closures === 0 ? (
            <p>此期間尚無 Issue 關閉紀錄。</p>
          ) : (
            <>
              <section>
                <h3 className="font-semibold">每日關閉次數</h3>
                <ol className="mt-3 flex h-20 items-end gap-1">
                  {pulse.daily.map((day) => (
                    <li
                      key={day.date}
                      title={day.date + ' · ' + day.count}
                      className="flex-1 rounded-t bg-primary"
                      style={{
                        height: Math.max(
                          2,
                          (day.count / Math.max(...pulse.daily.map((d) => d.count))) * 80,
                        ),
                      }}
                    >
                      <span className="sr-only">
                        {day.date} · {day.count} 次
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
              <section>
                <h3 className="font-semibold">最近關閉活動</h3>
                <ul className="divide-y">
                  {pulse.recent.map((event) => (
                    <li key={event.id} className="flex flex-wrap justify-between gap-2 py-2">
                      <Link
                        className="underline"
                        to="/repositories/$ownerId/$repositoryId/issues/$issueNumber"
                        params={{ ownerId, repositoryId, issueNumber: String(event.number) }}
                      >
                        Issue #{event.number}
                      </Link>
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
