import { nextUtcHourOfDay, utcDayMs } from '../../../core/time/time-calendar-day.core.ts'

export const digestDay = utcDayMs
/** Return the first 03:00 UTC boundary strictly after subscription, even when it starts exactly at 03:00. */
export function nextDigestSlot(now: number) {
  return nextUtcHourOfDay(now, 3)
}
