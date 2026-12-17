/** Milliseconds in a UTC day. Local-time days may have a different duration. */
export const utcDayMs = 86_400_000

/** Inclusive UTC midnight containing the supplied epoch milliseconds. */
export function utcDayStart(at: number): number {
  return Math.floor(at / utcDayMs) * utcDayMs
}

/** UTC date of a valid Date timestamp. Preserve extended years so date-only input checks reject them. */
export function utcDayKey(at: number): string {
  return new Date(at).toISOString().split('T')[0]
}

/** First occurrence of the given UTC hour (0–23) strictly after the supplied instant. */
export function nextUtcHourOfDay(after: number, hour: number): number {
  const boundary = utcDayStart(after) + hour * 3_600_000
  return boundary > after ? boundary : boundary + utcDayMs
}

/** Parse a canonical Gregorian YYYY-MM-DD civil date at UTC midnight.
 * UTC is a comparison coordinate, not an appointment or a local time commitment.
 * Reject rollover, timestamps and noncanonical dates; callers own null and deadline policies.
 */
export function calendarDayTimestamp(value: unknown): number | undefined {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return
  const at = Date.parse(value + 'T00:00:00Z')
  return Number.isFinite(at) && utcDayKey(at) === value ? at : undefined
}

/** Canonical date-only input, without any source-specific lifecycle or timezone policy. */
export function isCalendarDay(value: unknown): value is string {
  return calendarDayTimestamp(value) !== undefined
}
