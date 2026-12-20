import type { CalendarHead } from '../../domain/workforce-scheduling-calendar-cache.service.ts'
import type { CalendarEdition } from '../../domain/workforce-scheduling-calendar.service.ts'

export type CalendarCache = {
  current: () => Promise<CalendarHead | undefined>
  snapshot: (version: string) => Promise<CalendarEdition | undefined>
  /** Atomically create the edition and advance the expected revision, or return the winning version. */
  publish: (revision: number, edition: CalendarEdition, refreshedAt: number) => Promise<string>
}
