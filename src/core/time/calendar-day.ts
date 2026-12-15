/** Parse a canonical Gregorian YYYY-MM-DD civil date at UTC midnight.
 * UTC is a comparison coordinate, not an appointment or a local time commitment.
 * Reject rollover, timestamps and noncanonical dates; callers own null and deadline policies.
 */
export function calendarDayTimestamp(value: unknown): number | undefined {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return
  const at = Date.parse(value + 'T00:00:00Z')
  return Number.isFinite(at) && new Date(at).toISOString().slice(0, 10) === value ? at : undefined
}

/** Canonical date-only input, without any source-specific lifecycle or timezone policy. */
export function isCalendarDay(value: unknown): value is string {
  return calendarDayTimestamp(value) !== undefined
}
