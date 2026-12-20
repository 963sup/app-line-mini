import { utcDayMs, utcDayStart } from '../../../core/time/time-calendar-day.core.ts'

/** Count complete UTC days plus the current day through the observation instant. */
export function pulseWindow(days: 7 | 30, now: number) {
  return { from: utcDayStart(now) - (days - 1) * utcDayMs, until: now + 1 }
}
