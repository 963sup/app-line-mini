import type { CalendarEntry } from '../../../domain/confirmed-item/calendar-entry.ts'

export interface CalendarEntryStore {
  /** Null blocks access to an ID from an earlier ownership generation. */
  read: () => Promise<CalendarEntry | undefined | null>
  save: (entry: CalendarEntry) => void
}
