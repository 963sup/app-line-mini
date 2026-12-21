import { resolveSchedule } from '../domain/workforce-scheduling-schedule.aggregate.ts'
import type { Schedule } from '../domain/workforce-scheduling-schedule.aggregate.ts'
import type { WorkEvidence } from '../ports/outbound/workforce-participation.out-port.ts'

/** Publication and checkout both require the pinned Taiwan edition and all substitutions settled. */
export async function readConfirmedSchedule(
  plan: Schedule,
  source: Pick<WorkEvidence, 'calendar'>,
) {
  const calendar = await source.calendar(plan.calendarVersion)
  if (!calendar || calendar.timeZone !== 'Asia/Taipei') return
  const schedule = resolveSchedule(plan, calendar)
  if (schedule.status === 'ok' && !schedule.pendingSubstitutions.length) return schedule
}
