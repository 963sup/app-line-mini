import { partitionIntervals } from './workforce-working-time-time-interval.vo.ts'

type Span = { from: number; until: number }

/** One local day of validated, clipped observations. All worked time consumes both limits.
 * Only scheduled time before both limits is regular. Each remaining instant is a candidate once. */
export function assessWorkDay(input: {
  attendance: Array<Span>
  deductions: Array<Span>
  shifts: ReadonlyArray<Span>
  dailyLimitMs: number
  periodRemainingMs: number
}) {
  const { attendance, deductions, shifts, dailyLimitMs, periodRemainingMs } = input
  const observed = partitionIntervals(attendance, 'union')
  if (observed.status !== 'ok') return
  const work = partitionIntervals(observed.segments, 'difference', deductions)
  if (work.status !== 'ok') return
  let remaining = Math.max(0, Math.min(dailyLimitMs, periodRemainingMs))
  const eligible = work.segments.map(({ from, until }) => {
    const used = Math.min(until - from, remaining)
    remaining -= used
    return { from, until: from + used }
  })
  const regular = partitionIntervals(eligible, 'intersection', shifts)
  if (regular.status !== 'ok') return
  return {
    observedMs: observed.durationMs,
    deductedMs: observed.durationMs - work.durationMs,
    workedMs: work.durationMs,
    regularMs: regular.durationMs,
    overtimeCandidateMs: work.durationMs - regular.durationMs,
  }
}
