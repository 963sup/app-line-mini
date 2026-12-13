import { calendarDayTimestamp } from '../../../../core/time/calendar-day.ts'

/** Calendar dates are UTC days, matching the existing daily scheduler. */
export function sourceDeadlineDue(dueOn: string, now: number) {
  const day = calendarDayTimestamp(dueOn)
  return day !== undefined && day <= now
}

export function nextSourceReminderCheck(now: number) {
  return (Math.floor(now / 86_400_000) + 1) * 86_400_000
}
