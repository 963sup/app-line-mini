/// <reference lib="esnext.temporal" />
import { isCalendarDay } from '../../../core/time/time-calendar-day.core.ts'
import { partitionIntervals } from './workforce-working-time-time-interval.model.ts'

type CalendarEvent = Readonly<{
  id: string
  date: string
  name: string
  category: 'public-holiday' | 'observance' | 'working-day' | 'day-off'
}>

/** The caller supplies one complete, immutable edition for an inclusive local date range. */
export type CalendarEdition = Readonly<{
  calendarId: string
  source: string
  version: string
  timeZone: string
  firstDay: string
  lastDay: string
  events: ReadonlyArray<CalendarEvent>
}>

/** Project one observation onto local dates. No holiday or pay entitlement is inferred. */
export function calendarSegments(
  observation: Readonly<{ from: number; until?: number }>,
  edition: CalendarEdition,
) {
  const invalid = { status: 'invalid' } as const
  const { calendarId, source, version, timeZone, firstDay, lastDay, events } = edition
  if (
    !calendarId.trim() ||
    !source.trim() ||
    !version.trim() ||
    !isCalendarDay(firstDay) ||
    !isCalendarDay(lastDay) ||
    firstDay > lastDay ||
    observation.until === undefined
  )
    return invalid

  const unique = new Map<string, CalendarEvent>()
  for (const event of events) {
    const { id, date, name, category } = event
    if (
      !id.trim() ||
      !name.trim() ||
      !isCalendarDay(date) ||
      date < firstDay ||
      date > lastDay ||
      !['public-holiday', 'observance', 'working-day', 'day-off'].includes(category)
    )
      return invalid
    const previous = unique.get(id)
    if (
      previous &&
      (previous.date !== date || previous.name !== name || previous.category !== category)
    )
      return invalid
    unique.set(id, { id, date, name, category })
  }
  const local = (ms: number) =>
    Temporal.Instant.fromEpochMilliseconds(ms).toZonedDateTimeISO(timeZone)
  let cuts: Array<number>
  try {
    const day = local(observation.from).toPlainDate()
    const end = local(observation.until).toPlainDate()
    if (!isCalendarDay(day.toString()) || !isCalendarDay(end.toString())) return invalid
    // A skipped civil date can share its first instant with the following date.
    cuts = Array.from(
      { length: day.until(end).days },
      (_, i) => day.add({ days: i + 1 }).toZonedDateTime(timeZone).epochMilliseconds,
    )
  } catch (error) {
    if (error instanceof RangeError) return invalid
    throw error
  }
  const result = partitionIntervals([observation], 'union', [], cuts)
  if (result.status !== 'ok') return result
  const byDate = new Map<string, Array<CalendarEvent>>()
  for (const event of unique.values()) {
    const list = byDate.get(event.date) ?? []
    list.push(event)
    byDate.set(event.date, list)
  }
  const segments = result.segments.map(({ from, until }) => {
    const date = local(from).toPlainDate().toString()
    const entries = date < firstDay || date > lastDay ? null : (byDate.get(date) ?? [])
    return { from, until, date, events: entries }
  })
  return {
    status: 'ok',
    calendarId,
    source,
    version,
    timeZone,
    segments,
    durationMs: result.durationMs,
  } as const
}
