import { useQuery, queryOptions } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Button } from '@/shadcn/components/ui/button'
import { failureText } from '@/app/feedback/failure-text'
import { run as read } from '../../../../routes/functions/repository/insights/read-source-insights.functions'
import type { VersionScope } from '../../../../contexts/repository/contracts/client.ts'

type Section = 'community' | 'traffic' | 'dependency' | 'actions'
export function sourceInsightOptions(scope: VersionScope, section: Section) {
  return queryOptions({
    queryKey: [
      'repository.source-insights',
      scope.subject,
      scope.ownerId,
      scope.repositoryId,
      section,
    ],
    queryFn: async ({ signal }) => {
      const result = await read({ data: { ...scope, section }, signal })
      if (result.status !== 'ok') throw result
      if (result.section !== section) throw new Error('Unexpected insight projection')
      return result
    },
  })
}

type Row = { day: string; value: number | null }
function Series({
  title,
  rows,
  unit = '次',
}: {
  title: string
  rows: readonly Row[]
  unit?: string
}) {
  const max = Math.max(1, ...rows.map((row) => row.value ?? 0))
  return (
    <article className="grid min-w-0 gap-2 rounded-lg border p-3">
      <h3 className="font-semibold">{title}</h3>
      <ol aria-label={title} className="grid gap-1">
        {rows.map((row) => (
          <li
            key={row.day}
            className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 text-xs"
          >
            <span>{row.day}</span>
            <div aria-hidden="true" className="h-3 overflow-hidden rounded bg-muted">
              {row.value !== null && (
                <div
                  className="h-full bg-primary"
                  style={{ width: (row.value / max) * 100 + '%' }}
                />
              )}
            </div>
            <span className="tabular-nums">
              {row.value === null ? '—' : row.value + ' ' + unit}
            </span>
          </li>
        ))}
      </ol>
    </article>
  )
}
type Endpoint = { repositoryId: string; ownerId: string; number: number; title: string }
type Edge = { source: Endpoint; target: Endpoint }

export function SourceInsights({
  scope,
  section,
  performance = false,
  renderIssue,
}: {
  scope: VersionScope
  section: Section
  performance?: boolean
  renderIssue: (ownerId: string, repositoryId: string, number: number, title: string) => ReactNode
}) {
  const query = useQuery(sourceInsightOptions(scope, section))
  if (query.isPending) return <p role="status">載入來源洞察…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          重試
        </Button>
      </p>
    )
  const result = query.data
  if (result.section === 'community')
    return (
      <section className="grid gap-3">
        <p className="text-sm text-muted-foreground">
          最近 14 個 UTC
          日。參與活動只計已保留且有作者、建立時間的討論與留言；首次為目前可追溯的最早參與，不代表真正首次。匿名訪客尚無觀測來源。每日資料為已記錄的參與下限。
        </p>
        {(result.unknown > 0 || result.limited) && (
          <p role="status" className="text-xs text-muted-foreground">
            歷史覆蓋不完整：缺少有效中繼資料 {result.unknown} 筆。
            {result.limited ? '查詢已達候選上限。' : ''}
          </p>
        )}
        <div className="grid gap-3 lg:grid-cols-2">
          <Series
            title="Contribution activity"
            rows={result.daily.map((d) => ({ day: d.day, value: d.discussions + d.comments }))}
          />
          <Series
            title="Discussions page views"
            rows={result.traffic.map((d) => ({ day: d.day, value: d.discussions }))}
          />
          <Series
            title="Discussions daily contributors"
            rows={result.daily.map((d) => ({ day: d.day, value: d.contributors }))}
            unit="人"
          />
          <Series
            title="Discussions new contributors"
            rows={result.daily.map((d) => ({ day: d.day, value: d.first }))}
            unit="人"
          />
        </div>
        <p className="text-xs text-muted-foreground">
          瀏覽量「—」表示該日未記錄。資料達上限時不宣稱完整。
        </p>
      </section>
    )
  if (result.section === 'traffic')
    return (
      <section className="grid gap-3">
        <p className="text-sm text-muted-foreground">
          最近 14 個 UTC
          日的已登入授權頁面瀏覽觀測；同一頁面請求於當日去重。每日不重複帳戶以日內識別計量，不跨日追蹤。尚未收集匿名瀏覽、下載、Clone
          或外部來源。
        </p>
        <div className="grid gap-3 lg:grid-cols-2">
          <Series title="Views" rows={result.daily.map((d) => ({ day: d.day, value: d.views }))} />
          <Series
            title="Unique daily visitors"
            rows={result.daily.map((d) => ({ day: d.day, value: d.unique }))}
            unit="人"
          />
        </div>
        <article className="grid gap-2 rounded-lg border p-3">
          <h3 className="font-semibold">Popular content</h3>
          {result.sections.length ? (
            <ol className="divide-y">
              {result.sections.map((row) => (
                <li key={row.section} className="flex justify-between gap-2 py-2 text-sm">
                  <span>{row.section}</span>
                  <span>{row.count}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p>目前沒有已保存的瀏覽觀測。</p>
          )}
        </article>
        <p className="text-xs text-muted-foreground">
          「—」為未收集日；
          {result.daily.some((d) => d.limited)
            ? '至少一日已達 1000 筆上限，顯示已記錄數而非完整流量。'
            : '每日觀測上限 1000 筆。'}
        </p>
      </section>
    )
  if (result.section === 'dependency') {
    function list(title: string, edges: Edge[]) {
      return (
        <article className="grid gap-2 rounded-lg border p-3">
          <h3 className="font-semibold">
            {title} · {edges.length}
          </h3>
          {edges.length ? (
            <ul className="divide-y">
              {edges.map((edge) => (
                <li
                  key={JSON.stringify([
                    edge.source.repositoryId,
                    edge.source.number,
                    edge.target.repositoryId,
                    edge.target.number,
                  ])}
                  className="grid gap-1 py-2 text-sm"
                >
                  <div className="break-words">
                    {renderIssue(
                      edge.source.ownerId,
                      edge.source.repositoryId,
                      edge.source.number,
                      edge.source.title,
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground">↓ blocks</span>
                  <div className="break-words">
                    {renderIssue(
                      edge.target.ownerId,
                      edge.target.repositoryId,
                      edge.target.number,
                      edge.target.title,
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">目前沒有可讀的直接阻擋關係。</p>
          )}
        </article>
      )
    }
    return (
      <section className="grid gap-3">
        <p className="text-sm text-muted-foreground">
          直接 Issue 阻擋依賴；來源 Issue 阻擋目標
          Issue。父子關係不混算。兩端須可讀，每個方向最多檢查 100 個候選，不宣稱完整或傳遞依賴。
        </p>
        <div className="grid gap-3 lg:grid-cols-2">
          {list('Dependencies', result.dependencies)}
          {list('Dependents', result.dependents)}
        </div>
      </section>
    )
  }
  if (performance)
    return (
      <section className="grid gap-3">
        <h3 className="font-semibold">Internal workflow performance</h3>
        <p className="text-sm text-muted-foreground">
          實際 Issue 關閉事件訂閱：近 168
          小時觸發且已保存收據的執行。測量從事件到訂閱者開始，以及開始到收據持久化的時間；不等同
          Runner 工作時間。
        </p>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {[
            ['Measured runs', String(result.measured)],
            [
              'Average queue delay',
              result.averageQueueMs === null
                ? '尚無測量'
                : Math.round(result.averageQueueMs) + ' ms',
            ],
            [
              'Average receipt latency',
              result.averageProcessingMs === null
                ? '尚無測量'
                : Math.round(result.averageProcessingMs) + ' ms',
            ],
            ['Pending deliveries', String(result.pending)],
            ['Measured attempts', String(result.deliveryAttempts.attempts)],
            ['Delivery errors', String(result.deliveryAttempts.errors)],
            [
              'Observed attempt error rate',
              result.deliveryAttempts.errorRate === null
                ? '尚無測量'
                : (result.deliveryAttempts.errorRate * 100).toFixed(1) + '%',
            ],
            [
              'Mean attempt duration',
              result.deliveryAttempts.averageMs === null
                ? '尚無測量'
                : Math.round(result.deliveryAttempts.averageMs) + ' ms',
            ],
          ].map(([label, value]) => (
            <div key={label} className="rounded-lg border p-3">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-1 break-words text-xl font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="grid gap-3 lg:grid-cols-2">
          <Series
            title="Daily queue delay"
            rows={result.daily.map((d) => ({
              day: d.day,
              value: d.averageQueueMs === null ? null : Math.round(d.averageQueueMs),
            }))}
            unit="ms"
          />
          <Series
            title="Daily receipt latency"
            rows={result.daily.map((d) => ({
              day: d.day,
              value: d.averageProcessingMs === null ? null : Math.round(d.averageProcessingMs),
            }))}
            unit="ms"
          />
        </div>
        <p className="text-xs text-muted-foreground">
          觀測嘗試的錯誤率只計實際訂閱投遞結果；未保存或尚未開始的嘗試不計入。不是終態 Run
          失敗率、取消率或 Runner Job 時間。舊收據缺少開始時間時不納入耗時平均。
          {result.attemptsLimited ? '本次嘗試最多 500 筆。' : ''}
          {result.limited ? '本次最多統計 500 筆候選 Run。' : ''}
        </p>
      </section>
    )
  return (
    <section className="grid gap-3">
      <h3 className="font-semibold">Internal workflow usage</h3>
      <p className="text-sm text-muted-foreground">
        近 168 小時已保存的 Issue 關閉訂閱 Run：{result.count} 筆；目前待投遞 {result.pending}{' '}
        筆（不限制觸發期間）。
      </p>
      <dl className="grid grid-cols-2 gap-2">
        <div className="rounded-lg border p-3">
          <dt className="text-xs text-muted-foreground">Observed attempts</dt>
          <dd className="text-xl font-semibold">{result.deliveryAttempts.attempts}</dd>
        </div>
        <div className="rounded-lg border p-3">
          <dt className="text-xs text-muted-foreground">Total observed attempt duration</dt>
          <dd className="text-xl font-semibold">
            {Math.round(result.deliveryAttempts.totalMs)} ms
          </dd>
        </div>
      </dl>
      <Series
        title="Recorded runs by trigger date"
        rows={result.daily.map((d) => ({ day: d.day, value: d.count }))}
      />
      <p className="text-xs text-muted-foreground">
        內部工作流程與公開 Actions 目錄分列，不虛構 Runner 計費分鐘。
        {result.limited ? '本次最多統計 500 筆候選 Run。' : ''}
      </p>
    </section>
  )
}
