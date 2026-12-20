import {
  calendarDayTimestamp,
  utcDayKey,
  utcDayMs,
  utcDayStart,
} from '../../../core/time/time-calendar-day.core.ts'

export function contributionPeriod(year: number | undefined, now = Date.now()) {
  const today = new Date(now)
  const until = utcDayStart(now) + utcDayMs
  if (year === undefined) {
    const end = new Date(until)
    const startDay = Math.min(
      end.getUTCDate(),
      new Date(Date.UTC(end.getUTCFullYear() - 1, end.getUTCMonth() + 1, 0)).getUTCDate(),
    )
    return { from: Date.UTC(end.getUTCFullYear() - 1, end.getUTCMonth(), startDay), until }
  }
  if (!Number.isInteger(year) || year < 1970 || year > today.getUTCFullYear())
    throw new Error('無效的年度')
  return { from: Date.UTC(year, 0, 1), until: Math.min(until, Date.UTC(year + 1, 0, 1)) }
}
export function contributionDays(from: number, until: number) {
  return Array.from({ length: (until - from) / utcDayMs }, (_, i) => utcDayKey(from + i * utcDayMs))
}

/** Intersect a canonical UTC day or month with the contribution window [from, until).
 * A valid but disjoint request has no rows. Malformed dates retain the input error.
 */
export function contributionInterval(date: string, year: number | undefined, now = Date.now()) {
  const month = date.length === 7
  const start = calendarDayTimestamp(month ? date + '-01' : date)
  if (start === undefined) throw new Error('無效的日期')
  const next = new Date(start)
  if (month) next.setUTCMonth(next.getUTCMonth() + 1)
  else next.setUTCDate(next.getUTCDate() + 1)
  const period = contributionPeriod(year, now)
  const from = Math.max(start, period.from)
  const until = Math.min(next.getTime(), period.until)
  return from < until ? { from, until } : undefined
}
