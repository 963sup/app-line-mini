import { calendarSegments } from '../../../domain/scheduling/calendar.ts'
import type { CalendarEdition } from '../../../domain/scheduling/calendar.ts'
import { intervalDuration } from '../../../domain/working-time/time-interval.ts'

/** Only caller-supplied instants are projected. No participation records are read. */
export async function projectParticipationCalendar(
  observation: Readonly<{ from: number; until: number }>,
  readEdition: () => Promise<CalendarEdition>,
) {
  if (intervalDuration(observation) === undefined) return { status: 'invalid' } as const
  return calendarSegments(observation, await readEdition())
}
