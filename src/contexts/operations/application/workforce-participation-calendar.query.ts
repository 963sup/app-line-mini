import { calendarSegments } from '../domain/workforce-scheduling-calendar.model.ts'
import type { CalendarEdition } from '../domain/workforce-scheduling-calendar.model.ts'
import { intervalDuration } from '../domain/workforce-working-time-time-interval.model.ts'

/** Only caller-supplied instants are projected. No participation records are read. */
export async function projectParticipationCalendar(
  observation: Readonly<{ from: number; until: number }>,
  readEdition: () => Promise<CalendarEdition>,
) {
  if (intervalDuration(observation) === undefined) return { status: 'invalid' } as const
  return calendarSegments(observation, await readEdition())
}
