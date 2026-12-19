import { calendarLookup } from '../../../domain/scheduling/calendar-cache.ts'
import { resolveSchedule } from '../../../domain/scheduling/schedule.ts'
import type { Schedule } from '../../../domain/scheduling/schedule.ts'
import type { CalendarCache } from '../../ports/out/participation/calendar-cache.ts'

/** Read only the requested edition. The caller supplies the person's verified schedule facts. */
export async function readSchedule(plan: Schedule, cache: Pick<CalendarCache, 'snapshot'>) {
  const lookup = calendarLookup(plan.calendarVersion, undefined, 0)
  if (lookup.kind !== 'snapshot') return { status: 'invalid' } as const
  const calendar = await cache.snapshot(lookup.version)
  if (!calendar) return { status: 'not-found' } as const
  return resolveSchedule(plan, calendar)
}
