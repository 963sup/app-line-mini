import { intervalDuration } from '../domain/workforce-working-time-time-interval.vo.ts'
import { resolveSchedule } from '../domain/workforce-scheduling-schedule.aggregate.ts'
import { assessWorkDay } from '../domain/workforce-working-time-assessment.service.ts'
import type {
  Observation,
  WorkEvidence,
} from '../ports/outbound/workforce-participation.out-port.ts'
import type { WorkPeriod, WorkingTime } from '../contracts/workforce-public.api.ts'

import { includesWorkObservation } from '../domain/workforce-working-time-organization.policy.ts'

type Origin = {
  ownerId: string
  repositoryId: string
  ownerGeneration: number
  sessions: WorkEvidence['sessions']
  records: WorkEvidence['records']
}

/** Bind every interval to its own source generation before combining a member's timeline. */
export function organizationObservations(
  organizationId: string,
  subject: string,
  origins: Array<Origin>,
) {
  const current = origins.filter((origin) => origin.ownerId === organizationId)
  return {
    async sessions() {
      const groups = await Promise.all(
        current.map(async (origin) =>
          (await origin.sessions()).filter((s) =>
            includesWorkObservation(organizationId, subject, origin, s),
          ),
        ),
      )
      return groups.flat()
    },
    async records() {
      const groups = await Promise.all(
        current.map(async (origin) =>
          (await origin.records()).filter((r) => r.subject === subject),
        ),
      )
      return groups.flat()
    },
  }
}
const localDay = (ms: number) =>
  Temporal.Instant.fromEpochMilliseconds(ms).toZonedDateTimeISO('Asia/Taipei').toPlainDate()

/** Recompute through the selected checkout. A correction replaces its source, never adds it twice. */
export async function readWorkingTime(
  anchor: Observation,
  source: WorkEvidence,
): Promise<WorkingTime | undefined> {
  const end = anchor.checkedOutAt
  const elapsedMs = intervalDuration({ from: anchor.checkedInAt, until: end })
  if (end === undefined || elapsedMs === undefined) return
  return assessWindow(anchor.subject, anchor.checkedInAt, end, source, anchor)
}

export async function assessWindow(
  subject: string,
  begin: number,
  end: number,
  source: WorkEvidence,
  anchor?: Observation,
): Promise<WorkingTime> {
  const elapsedMs = end - begin
  const incomplete = { status: 'incomplete', elapsedMs } as const
  if (!elapsedMs) return incomplete
  const first = localDay(begin)
  const last = localDay(end - 1)
  const count = first.until(last).days + 1
  if (count > 366) return incomplete
  const selected = new Set<WorkPeriod>()
  for (let i = 0; i < count; i++) {
    const date = first.add({ days: i }).toString()
    const matches = source.periods.filter(
      (p) => p.plan.subject === subject && p.plan.days.some((day) => day.date === date),
    )
    if (!matches.length) return { status: 'missing-plan', elapsedMs }
    if (matches.length !== 1) return incomplete
    selected.add(matches[0])
  }
  const records = (await source.records()).filter((row) => row.subject === subject)
  const sessions = (await source.sessions()).filter((s) => s.subject === subject)
  if (
    anchor &&
    !sessions.some(
      (s) =>
        s.ownerGeneration === anchor.ownerGeneration &&
        s.id === anchor.id &&
        s.checkedInAt === anchor.checkedInAt &&
        s.checkedOutAt === end,
    )
  )
    return incomplete
  const replacements = new Set<string>()
  const extra = []
  for (const row of records) {
    if (row.kind !== 'correction' || row.status !== 'approved') continue
    if (!intervalDuration(row) || row.until === undefined) return incomplete
    if (row.sessionId) {
      if (replacements.has(row.sessionId)) return incomplete
      replacements.add(row.sessionId)
    }
    extra.push({ from: row.from, until: row.until })
  }
  const spans = [...extra]
  for (const s of sessions) {
    if (replacements.has(s.id) || s.checkedInAt >= end) continue
    const span = { from: s.checkedInAt, until: s.checkedOutAt }
    if (intervalDuration(span) === undefined || span.until === undefined) return incomplete
    spans.push({ from: span.from, until: span.until })
  }
  const days: Extract<WorkingTime, { status: 'calculated' }>['days'] = []
  for (const policy of selected) {
    const calendar = await source.calendar(policy.plan.calendarVersion)
    if (!calendar || calendar.timeZone !== 'Asia/Taipei') return incomplete
    const schedule = resolveSchedule(policy.plan, calendar)
    if (schedule.status !== 'ok' || schedule.pendingSubstitutions.length) return incomplete
    let periodWorkedMs = 0
    const start = Temporal.PlainDate.from(schedule.days[0].date)
    for (const [index, day] of schedule.days.entries()) {
      const date = start.add({ days: index })
      if (
        date.toString() !== day.date ||
        source.periods.some(
          (p) =>
            p !== policy &&
            p.plan.subject === subject &&
            p.plan.days.some((d) => d.date === day.date),
        )
      )
        return incomplete
      const from = date.toZonedDateTime(schedule.timeZone).epochMilliseconds
      if (from >= end) break
      const until = Math.min(
        end,
        date.add({ days: 1 }).toZonedDateTime(schedule.timeZone).epochMilliseconds,
      )
      const attendance = spans
        .filter((s) => s.from < until && s.until > from)
        .map((s) => ({ from: Math.max(from, s.from), until: Math.min(until, s.until) }))
      const deductions = []
      for (const r of records) {
        if (
          r.kind !== 'break' ||
          policy.breakRule === 'paid' ||
          r.from >= until ||
          (r.until !== undefined && r.until <= from)
        )
          continue
        if (r.status !== 'closed' || r.until === undefined || intervalDuration(r) === undefined)
          return incomplete
        deductions.push({ from: r.from, until: r.until })
      }
      const result = assessWorkDay({
        attendance,
        deductions,
        shifts: day.expected,
        dailyLimitMs: policy.dailyLimitMs,
        periodRemainingMs: policy.periodLimitMs - periodWorkedMs,
      })
      if (!result) return incomplete
      periodWorkedMs += result.workedMs
      if (day.date >= first.toString())
        days.push({
          ...result,
          date: day.date,
          kind: day.kind,
          policyVersion: policy.policyVersion,
          scheduleVersion: schedule.version,
          calendarVersion: schedule.calendarVersion,
          periodWorkedMs,
          periodLimitMs: policy.periodLimitMs,
        })
    }
  }
  return days.length === count ? { status: 'calculated', elapsedMs, days } : incomplete
}
