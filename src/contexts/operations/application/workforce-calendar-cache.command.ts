import { calendarLookup } from '../domain/workforce-scheduling-calendar-cache.service.ts'
import type { CalendarCache } from '../ports/outbound/workforce-calendar-cache.out-port.ts'
import { calendarSegments } from '../domain/workforce-scheduling-calendar.service.ts'
import type { CalendarEdition } from '../domain/workforce-scheduling-calendar.service.ts'
import { intervalDuration } from '../domain/workforce-working-time-time-interval.vo.ts'
import { projectParticipationCalendar } from './workforce-participation-calendar.query.ts'

export async function cachedCalendar(
  observation: Readonly<{ from: number; until: number }>,
  version: string | undefined,
  cache: CalendarCache,
  download: () => Promise<CalendarEdition>,
  clock: () => number,
) {
  if (intervalDuration(observation) === undefined) return { status: 'invalid' } as const
  const head = version === undefined ? await cache.current() : undefined
  const lookup = calendarLookup(version, head, version === undefined ? clock() : 0)
  if (lookup.kind === 'invalid') return { status: 'invalid' } as const
  let selected: string
  if (lookup.kind === 'refresh') {
    // Fetch once outside the retryable transaction. Reject invalid editions before publication.
    const edition = await download()
    const projection = calendarSegments(observation, edition)
    if (projection.status !== 'ok') return projection
    selected = await cache.publish(lookup.revision, edition, clock())
    if (selected === edition.version) return projection
  } else selected = lookup.version
  const saved = await cache.snapshot(selected)
  if (!saved) {
    if (version !== undefined) return { status: 'not-found' } as const
    throw new Error('Missing current calendar snapshot')
  }
  return projectParticipationCalendar(observation, () => Promise.resolve(saved))
}
