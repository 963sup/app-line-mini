import { attemptTiming, isAttemptTime } from './repository-actions-attempt-timing.model.ts'
import { utcDayKey, utcDayMs } from '../../../core/time/time-calendar-day.core.ts'
import { internalClosureWorkflow } from './repository-actions-automations.model.ts'

export type RunMetric = {
  workflow: string
  occurredAt: number
  startedAt?: number
  recordedAt?: number
}
export { internalClosureWorkflow }

/** A rolling seven-day window including both the first millisecond and the observation time. */
export function actionWindow(now: number) {
  return { from: now - 7 * utcDayMs, until: now + 1 }
}

export type ActionWindow = ReturnType<typeof actionWindow>

/** Internal receipts count even when a timestamp is missing or unusable for latency. */
export function summarizeRunMetrics(
  runs: ReadonlyArray<RunMetric>,
  pending: number,
  { from, until }: ActionWindow,
) {
  const daily = new Map<
    string,
    { count: number; measured: number; queueMs: number; processingMs: number }
  >()
  let count = 0,
    measured = 0,
    queueMs = 0,
    processingMs = 0
  for (const { workflow, occurredAt, startedAt, recordedAt } of runs) {
    if (
      workflow !== internalClosureWorkflow ||
      !isAttemptTime(occurredAt) ||
      !(occurredAt >= from && occurredAt < until)
    )
      continue
    const day = utcDayKey(occurredAt)
    const row = daily.get(day) ?? { count: 0, measured: 0, queueMs: 0, processingMs: 0 }
    daily.set(day, row)
    row.count++
    count++
    const timing = attemptTiming(occurredAt, startedAt, recordedAt)
    if (timing?.processingMs === undefined) continue
    const { queueMs: queue, processingMs: processing } = timing
    row.measured++
    row.queueMs += queue
    row.processingMs += processing
    measured++
    queueMs += queue
    processingMs += processing
  }
  return {
    count,
    pending,
    measured,
    daily: [...daily]
      .map(([day, row]) => ({
        day,
        count: row.count,
        measured: row.measured,
        averageQueueMs: row.measured ? row.queueMs / row.measured : null,
        averageProcessingMs: row.measured ? row.processingMs / row.measured : null,
      }))
      .sort((a, b) => a.day.localeCompare(b.day)),
    averageQueueMs: measured ? queueMs / measured : null,
    averageProcessingMs: measured ? processingMs / measured : null,
  }
}
