/** A calendar day has no invented UTC interval. A date-null calendar entry awaits a date. */
export type CalendarEntry = { cancelledAt?: number } & (
  | { id: string; kind: 'event'; title: string; date: string | null; assigneeLabel?: string | null }
  | { id: string; kind: 'reminder'; title: string; date: string; completedAt?: number }
)

export type CalendarEntryCommand =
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

function validCalendarDay(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(date)) return false
  const timestamp = Date.parse(date)
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === date
}

export function changeCalendarEntry(
  current: CalendarEntry | undefined,
  command: Exclude<CalendarEntryCommand, { action: 'read' }>,
) {
  if (command.action === 'adopt') {
    if (command.entry.date !== null && !validCalendarDay(command.entry.date)) return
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
      (command.date !== null && !validCalendarDay(command.date))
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
  if (entry.cancelledAt !== undefined || entry.kind !== 'reminder' || !validCalendarDay(entry.date))
    return
  return entry.completedAt === undefined ? { ...entry, completedAt: command.now } : entry
}
