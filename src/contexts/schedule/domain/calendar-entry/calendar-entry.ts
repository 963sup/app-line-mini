import { isCalendarDay } from '../../../../core/time/calendar-day.ts'

/** A calendar day has no invented UTC interval. A date-null calendar entry awaits a date. */
export type CalendarEntry = { cancelledAt?: number } & (
  | { id: string; kind: 'event'; title: string; date: string | null; assigneeLabel?: string | null }
  | { id: string; kind: 'reminder'; title: string; date: string; completedAt?: number }
)

export type CalendarEntryCommand =
  | { action: 'read' }
  | { action: 'adopt' | 'create'; entry: CalendarEntry }
  | {
      action: 'reschedule'
      confirmed?: CalendarEntry
      title?: string
      expectedTitle?: string
      date: string | null
      expectedDate: string | null
    }
  | { action: 'cancel'; confirmed?: CalendarEntry; now: number }
  | { action: 'complete'; confirmed?: Extract<CalendarEntry, { kind: 'reminder' }>; now: number }

export function changeCalendarEntry(
  current: CalendarEntry | undefined,
  command: Exclude<CalendarEntryCommand, { action: 'read' }>,
) {
  if (command.action === 'adopt' || command.action === 'create') {
    if (command.entry.date !== null && !isCalendarDay(command.entry.date)) return
    if (!current || command.action === 'adopt') return current ?? command.entry
    if (
      current.kind === command.entry.kind &&
      current.title === command.entry.title &&
      current.date === command.entry.date
    )
      return current
    return
  }
  if (
    !('confirmed' in command) &&
    command.action !== 'cancel' &&
    command.action !== 'complete' &&
    command.action !== 'reschedule'
  )
    return
  const entry = current ?? command.confirmed
  if (!entry) return
  if (command.action === 'reschedule') {
    if (
      entry.cancelledAt !== undefined ||
      (entry.kind === 'reminder' && entry.completedAt !== undefined)
    )
      return
    const title = command.title ?? entry.title
    if (entry.date === command.date && entry.title === title) return entry
    if (
      entry.date !== command.expectedDate ||
      (command.expectedTitle !== undefined && command.expectedTitle !== entry.title) ||
      (command.date !== null && !isCalendarDay(command.date))
    )
      return
    return entry.kind === 'event'
      ? { ...entry, date: command.date, title }
      : command.date !== null
        ? { ...entry, date: command.date, title }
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
