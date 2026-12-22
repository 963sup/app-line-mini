import { attemptTiming, isAttemptTime } from './repository-actions-attempt-timing.vo.ts'
import { utcDayKey, utcDayMs, utcDayStart } from '../../../core/time/time-calendar-day.core.ts'
import type { WorkflowRun } from './repository-actions-workflows.aggregate.ts'

/** Only attempts queued in the selected UTC window. Cancellation is separate from failure. */
export function publicMetrics(
  runs: ReadonlyArray<WorkflowRun>,
  now: number,
  days: number,
  workflow = '',
  result = '',
) {
  const from = utcDayStart(now) - (days - 1) * utcDayMs
  const daily = Array.from({ length: days }, (_, index) => ({
    day: utcDayKey(from + index * utcDayMs),
    attempts: 0,
    failed: 0,
  }))
  const entries = runs
    .flatMap((run) =>
      'attempts' in run && (!workflow || run.workflow === workflow)
        ? run.attempts
            .filter(
              (at) =>
                isAttemptTime(at.queuedAt) &&
                at.queuedAt >= from &&
                at.queuedAt <= now &&
                (!result || (at.conclusion ?? at.status) === result),
            )
            .map((at) => ({ id: run.trigger.id, workflow: run.workflow, at }))
        : [],
    )
    .sort(
      (a, b) =>
        b.at.queuedAt - a.at.queuedAt || a.id.localeCompare(b.id) || b.at.number - a.at.number,
    )
  const distinct = new Set<string>(),
    retried = new Set<string>()
  let elapsed = 0,
    timed = 0,
    queue = 0,
    started = 0,
    failed = 0,
    success = 0,
    cancelled = 0,
    failedMs = 0,
    failedTimed = 0
  for (const { id, at } of entries) {
    distinct.add(id)
    if (at.number > 1) retried.add(id)
    const row = daily[Math.floor((at.queuedAt - from) / utcDayMs)]
    row.attempts++
    if (at.conclusion === 'failure') {
      failed++
      row.failed++
    }
    if (at.conclusion === 'success') success++
    if (at.conclusion === 'cancelled') cancelled++
    const timing = attemptTiming(at.queuedAt, at.startedAt, at.completedAt)
    if (!timing) continue
    queue += timing.queueMs
    started++
    const duration = timing.processingMs
    if (duration === undefined) continue
    elapsed += duration
    timed++
    if (at.conclusion === 'failure') {
      failedMs += duration
      failedTimed++
    }
  }
  return {
    entries,
    daily,
    runs: distinct.size,
    success,
    failed,
    cancelled,
    elapsed: timed ? elapsed : null,
    average: timed ? elapsed / timed : null,
    queue: started ? queue / started : null,
    failedMs: failedTimed === failed ? failedMs : null,
    retries: distinct.size ? retried.size / distinct.size : null,
    failRate: success + failed ? failed / (success + failed) : null,
  }
}
