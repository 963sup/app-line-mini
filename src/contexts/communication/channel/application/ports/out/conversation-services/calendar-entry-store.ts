import type { CalendarEntry } from '../../../../domain/confirmed-item/calendar-entry.ts'

export interface CalendarEntryStore {
  /** Null means the stored identity, ownership generation or source does not match. Only undefined is absent. */
  read: () => Promise<CalendarEntry | undefined | null>
  save: (entry: CalendarEntry) => void
}
