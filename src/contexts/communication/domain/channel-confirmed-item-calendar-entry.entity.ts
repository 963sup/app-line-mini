import { isCalendarDay } from '../../../core/time/time-calendar-day.core.ts'

/** A calendar day has no invented UTC interval. A date-null calendar entry awaits a date. */
export type CalendarEntry = Readonly<{ cancelledAt?: number }> &
  (
    | {
        id: string
        kind: 'event'
        title: string
        date: string | null
        assigneeLabel?: string | null
      }
    | { id: string; kind: 'reminder'; title: string; date: string; completedAt?: number }
  )

export type CalendarCommand =
  | { action: 'read' }
  | { action: 'adopt'; entry: CalendarEntry }
  | {
      action: 'reschedule'
      confirmed: CalendarEntry
      date: string | null
      expectedDate: string | null
    }
  | { action: 'cancel'; confirmed: CalendarEntry; now: number }
  | { action: 'complete'; confirmed: Extract<CalendarEntry, { kind: 'reminder' }>; now: number }
export function changeCalendarEntry(
  current: CalendarEntry | undefined,
  command: Exclude<CalendarCommand, { action: 'read' }>,
) {
  if (command.action === 'adopt') {
    if (command.entry.date !== null && !isCalendarDay(command.entry.date)) return
    return current ?? command.entry
  }
  const entry = current ?? command.confirmed
  if (command.action === 'reschedule') {
    if (
      entry.cancelledAt !== undefined ||
      (entry.kind === 'reminder' && entry.completedAt !== undefined)
    )
      return
    if (entry.date === command.date) return entry
    if (
      entry.date !== command.expectedDate ||
      (command.date !== null && !isCalendarDay(command.date))
    )
      return
    return entry.kind === 'event'
      ? { ...entry, date: command.date }
      : command.date !== null
        ? { ...entry, date: command.date }
        : undefined
  }
  if (command.action === 'cancel') {
    if (entry.kind === 'reminder' && entry.completedAt !== undefined) return
    return entry.cancelledAt === undefined ? { ...entry, cancelledAt: command.now } : entry
  }
  if (entry.cancelledAt !== undefined || entry.kind !== 'reminder' || !isCalendarDay(entry.date))
    return
  return entry.completedAt === undefined ? { ...entry, completedAt: command.now } : entry
}
