import { useSourceUpdates } from '../live'
import * as m from '@/app/i18n/generated/messages.js'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { publicMetrics } from '../../../../contexts/repository/contracts/client'
import { InsightChart } from '../insights/insight-chart'
import { useWorkflowRuns } from './use-workflow-runs'
import { formatNumber } from '@/app/i18n/formatting'
import { Button } from '@/shadcn/components/ui/button'
import { useQuery } from '@tanstack/react-query'
import { readActionsUsage } from '../../../../routes/functions/repository/actions/read-actions-usage.functions'
import { failureText } from '@/app/feedback/failure-text'
import { repositoryKeys } from '../query-keys'

export function ActionsUsage({
  subject,
  ownerId,
  repositoryId,
  renderRun,
  performance,
}: {
  subject: string
  ownerId: string
  repositoryId: string
  renderRun?: (id: string, label: string) => ReactNode
  performance?: boolean
}) {
  const runs = useWorkflowRuns(subject, ownerId, repositoryId)
  const [days, setDays] = useState(7),
    [workflow, setWorkflow] = useState(''),
    [result, setResult] = useState('')
  const queryKey = [...repositoryKeys.actions(subject, ownerId), repositoryId, 'usage-week']
  useSourceUpdates(subject, [{ channel: 'actions', id: repositoryId }], queryKey)
  const query = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const currentResult = await readActionsUsage({ data: { subject, repositoryId }, signal })
      if (currentResult.status === 'no-workflows') return null
      if (currentResult.status !== 'ok') throw currentResult
      return currentResult.count
    },
  })
  if (query.isPending) return <p role="status">{m.loading_usage()}</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          {m.retry()}
        </Button>
      </p>
    )
  if (query.data === null) return <p>{m.no_available_workflows()}</p>
  if (runs.isPending) return <p role="status">{m.loading_usage()}</p>
  if (runs.isError) return <p role="alert">{failureText(runs.error)}</p>
  const stats = publicMetrics(runs.data, runs.dataUpdatedAt, days, workflow, result)
  const percent = (n: number | null) =>
    n === null ? '—' : formatNumber(n, { style: 'percent', maximumFractionDigits: 1 })
  const duration = (n: number | null) => (n === null ? '—' : formatNumber(Math.round(n)) + ' ms')
  const options = [...new Set(runs.data.filter((r) => 'attempts' in r).map((r) => r.workflow))]
  return (
    <section className="grid min-w-0 gap-3 ui-panel">
      <h3 className="font-semibold">{m.public_metrics()}</h3>
      <p>
        {m.workflow_runs_last_week()}
        {m.record_count({ count: query.data })}
      </p>
      <div className="flex flex-wrap gap-2">
        <select
          aria-label={m.public_days()}
          className="rounded border bg-background p-2"
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
        >
          {[7, 14, 30].map((n) => (
            <option key={n} value={n}>
              {n} {m.public_days()}
            </option>
          ))}
        </select>
        <select
          aria-label="Workflow"
          className="max-w-full rounded border bg-background p-2"
          value={workflow}
          onChange={(e) => setWorkflow(e.target.value)}
        >
          <option value="">{m.all()} · Workflow</option>
          {options.map((w) => (
            <option key={w}>{w}</option>
          ))}
        </select>
        <select
          aria-label={m.public_result()}
          className="rounded border bg-background p-2"
          value={result}
          onChange={(e) => setResult(e.target.value)}
        >
          <option value="">
            {m.all()} · {m.public_result()}
          </option>
          {['success', 'failure', 'cancelled', 'queued'].map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </div>
      <p className="text-xs text-muted-foreground">{m.public_scope()}</p>
      <dl className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {(performance
          ? [
              [m.public_avg(), duration(stats.average)],
              [m.insight_average_queue(), duration(stats.queue)],
              [m.public_fail(), percent(stats.failRate)],
              [m.public_success(), percent(stats.failRate === null ? null : 1 - stats.failRate)],
              [m.public_failed_time(), duration(stats.failedMs)],
              [
                m.public_cancel(),
                percent(stats.entries.length ? stats.cancelled / stats.entries.length : null),
              ],
            ]
          : [
              ['Runs', stats.runs],
              ['Attempts', stats.entries.length],
              [m.insight_total_duration(), duration(stats.elapsed)],
              [m.public_retry(), percent(stats.retries)],
            ]
        ).map(([label, value]) => (
          <div key={label} className="ui-panel">
            <dt className="text-xs">{label}</dt>
            <dd className="break-all font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      {stats.entries.length > 0 && (
        <InsightChart
          title={m.public_by_day()}
          rows={stats.daily}
          series={[
            { key: 'attempts', label: 'Attempts', tone: 'blue' },
            { key: 'failed', label: 'failure', tone: 'red' },
          ]}
        />
      )}
      <details>
        <summary>
          {m.public_result()} · {stats.entries.length}
        </summary>
        <ol>
          {stats.entries.map(({ id, at, workflow: itemWorkflow }) => (
            <li className="border-b py-2 text-sm break-all" key={id + ':' + at.number}>
              {renderRun?.(
                id,
                itemWorkflow + ' · ' + new Date(at.queuedAt).toISOString() + ' #' + at.number,
              ) ?? id}{' '}
              · {at.conclusion ?? 'queued'}
            </li>
          ))}
        </ol>
      </details>
    </section>
  )
}
