import { internalClosureWorkflow } from './automations.ts'

export type RunMetric = {
  workflow: string
  occurredAt: number
  startedAt?: number
  recordedAt?: number
}
export { internalClosureWorkflow }

/** Internal subscriber receipt metrics are not a runner/job execution ledger. */
export function summarizeRunMetrics(runs: ReadonlyArray<RunMetric>, pending: number, now: number) {
  const start = now - 7 * 86_400_000
  const selected = runs.filter(
    (run) =>
      run.workflow === internalClosureWorkflow && run.occurredAt >= start && run.occurredAt <= now,
  )
  const daily = new Map<
    string,
    { count: number; measured: number; queueMs: number; processingMs: number }
  >()
  const measured = selected.filter(
    (run) =>
      typeof run.startedAt === 'number' &&
      typeof run.recordedAt === 'number' &&
      run.startedAt >= run.occurredAt &&
      run.recordedAt >= run.startedAt,
  )
  for (const run of selected) {
    const day = new Date(run.occurredAt).toISOString().slice(0, 10)
    const row = daily.get(day) ?? { count: 0, measured: 0, queueMs: 0, processingMs: 0 }
    row.count++
    if (measured.includes(run)) {
      row.measured++
      row.queueMs += run.startedAt! - run.occurredAt
      row.processingMs += run.recordedAt! - run.startedAt!
    }
    daily.set(day, row)
  }
  return {
    count: selected.length,
    pending,
    measured: measured.length,
    daily: [...daily]
      .map(([day, row]) => ({
        day,
        count: row.count,
        measured: row.measured,
        averageQueueMs: row.measured ? row.queueMs / row.measured : null,
        averageProcessingMs: row.measured ? row.processingMs / row.measured : null,
      }))
      .sort((a, b) => a.day.localeCompare(b.day)),
    averageQueueMs: measured.length
      ? measured.reduce((sum, run) => sum + run.startedAt! - run.occurredAt, 0) / measured.length
      : null,
    averageProcessingMs: measured.length
      ? measured.reduce((sum, run) => sum + run.recordedAt! - run.startedAt!, 0) / measured.length
      : null,
  }
}
