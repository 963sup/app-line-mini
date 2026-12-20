import { intervalDuration } from './workforce-working-time-time-interval.model.ts'
import type { CalendarEdition } from './workforce-scheduling-calendar.model.ts'

type Shift = Readonly<{ from: number; until: number }>
type BaseDay = Readonly<{
  date: string
  kind: 'working-day' | 'rest-day' | 'regular-day-off'
  shifts: ReadonlyArray<Shift>
}>
type Change = Readonly<{
  kind: 'transfer' | 'substitute'
  to: string
  agreementId: string
  subject: string
}>
/** A confirmed applicable holiday, not inferred from the external calendar alone. */
type Holiday = Readonly<{ date: string; eventId: string; basisId: string; change?: Change }>
export type Schedule = Readonly<{
  subject: string
  version: string
  calendarId: string
  calendarVersion: string
  days: ReadonlyArray<BaseDay>
  holidays: ReadonlyArray<Holiday>
}>

function plannedShifts(day: BaseDay, timeZone: string) {
  const start = Temporal.PlainDate.from(day.date).toZonedDateTime(timeZone)
  if (start.toPlainDate().toString() !== day.date) return
  if (['rest-day', 'regular-day-off'].includes(day.kind)) return day.shifts.length ? undefined : []
  if (day.kind !== 'working-day' || !day.shifts.length) return
  const end = start.toPlainDate().add({ days: 1 }).toZonedDateTime(timeZone).epochMilliseconds
  const shifts = day.shifts
    .map(({ from, until }) => ({ from, until }))
    .sort((a, b) => a.from - b.from)
  let boundary = start.epochMilliseconds
  for (const shift of shifts) {
    if (!intervalDuration(shift) || shift.from < boundary || shift.until > end) return
    boundary = shift.until
  }
  return shifts
}

/** Resolve one person's explicit local days against an already validated calendar edition. */
export function resolveSchedule(plan: Schedule, calendar: CalendarEdition) {
  const invalid = { status: 'invalid' } as const
  const { subject, version, calendarId, calendarVersion } = plan
  if (
    !subject.trim() ||
    !version.trim() ||
    !calendarId.trim() ||
    !calendarVersion.trim() ||
    calendarId !== calendar.calendarId ||
    calendarVersion !== calendar.version ||
    !plan.days.length
  )
    return invalid
  const days = new Map<string, BaseDay>()
  try {
    for (const day of plan.days) {
      if (days.has(day.date) || day.date < calendar.firstDay || day.date > calendar.lastDay)
        return invalid
      const shifts = plannedShifts(day, calendar.timeZone)
      if (!shifts) return invalid
      days.set(day.date, { date: day.date, kind: day.kind, shifts })
    }
  } catch (error) {
    if (error instanceof RangeError) return invalid
    throw error
  }
  const originals = new Map<string, Holiday>()
  for (const holiday of plan.holidays) {
    const { date, eventId, basisId } = holiday
    if (
      !days.has(date) ||
      originals.has(date) ||
      !basisId.trim() ||
      !calendar.events.some(
        (e) => e.id === eventId && e.date === date && e.category === 'public-holiday',
      )
    )
      return invalid
    originals.set(
      date,
      holiday.change
        ? { date, eventId, basisId, change: { ...holiday.change } }
        : { date, eventId, basisId },
    )
  }
  const effective = new Map<string, Holiday>()
  const pending: Array<string> = []
  for (const [date, day] of days) {
    const holiday = originals.get(date)
    if (!holiday) continue
    const { change } = holiday
    const working = day.kind === 'working-day'
    if (!change) {
      if (working) effective.set(date, holiday)
      else pending.push(date)
      continue
    }
    if (
      change.kind !== (working ? 'transfer' : 'substitute') ||
      change.subject !== subject ||
      !change.agreementId.trim() ||
      days.get(change.to)?.kind !== 'working-day' ||
      originals.has(change.to) ||
      effective.has(change.to)
    )
      return invalid
    effective.set(change.to, holiday)
  }
  const resolved = Array.from(days.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((day) => {
      const holiday = effective.get(day.date)
      const expected = holiday ? [] : day.shifts
      return {
        date: day.date,
        baseKind: day.kind,
        baseShifts: day.shifts,
        kind: holiday ? ('public-holiday' as const) : day.kind,
        original: originals.get(day.date),
        holiday,
        expected,
        expectedMs: expected.reduce((sum, s) => sum + s.until - s.from, 0),
      }
    })
  return {
    status: 'ok',
    subject,
    version,
    calendarId,
    calendarVersion,
    timeZone: calendar.timeZone,
    days: resolved,
    pendingSubstitutions: pending.sort(),
  } as const
}
