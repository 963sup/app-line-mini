import { canViewOrganizationParticipation } from '../../operations/contracts/workforce-public.api.ts'
import type { IssueClosed } from '../domain/repository-issue.aggregate.ts'
import type { RepositoryPulseEvent } from '../ports/outbound/repository-read-insights.out-port.ts'
import { utcDayKey, utcDayMs } from '../../../core/time/time-calendar-day.core.ts'
import { pulseWindow } from '../domain/repository-insights-pulse.service.ts'

/** Use current repository access before loading events, and limit check-in/out disclosure to its owner scope. */
export async function readPulse(
  subject: string,
  days: 7 | 30,
  now: number,
  access:
    | { canRead: boolean; ownerId: string; organizationMember: boolean; owner: boolean }
    | undefined,
  readEvents: (from: number, until: number) => Promise<Array<RepositoryPulseEvent>>,
) {
  if (!access?.canRead) return { status: 'not-found' } as const
  const { from, until } = pulseWindow(days, now)
  const activities = (await readEvents(from, until)).filter(
    (event) => event.occurredAt >= from && event.occurredAt < until,
  )
  const opened = activities
    .flatMap((event) =>
      event.type === 'issue.created' && event.resourceKind === 'issue'
        ? [{ number: event.number, at: event.occurredAt }]
        : [],
    )
    .sort((a, b) => b.at - a.at || b.number - a.number)
  const closures = activities.filter((event): event is IssueClosed => event.type === 'issue.closed')
  const participants = new Set<string>()
  for (const event of activities) {
    if (!event.actorId) continue
    switch (event.type) {
      case 'issue.assigned':
      case 'issue.closed':
        participants.add(event.actorId)
        break
      case 'activity.checked-in':
      case 'activity.checked-out':
        if (
          event.ownerId &&
          canViewOrganizationParticipation(subject, event.ownerId, event.actorId, access)
        )
          participants.add(event.actorId)
        break
    }
  }
  return {
    status: 'ok',
    pulse: {
      from,
      until,
      opened,
      activeIssues: new Set([...opened.map((e) => e.number), ...closures.map((e) => e.number)])
        .size,
      ...summarizePulse(closures, from, until),
      participants: [...participants].sort(),
    },
  } as const
}

function summarizePulse(events: ReadonlyArray<IssueClosed>, from: number, until: number) {
  const daily = Array.from({ length: Math.ceil((until - from) / utcDayMs) }, (_, index) => ({
    date: utcDayKey(from + index * utcDayMs),
    count: 0,
  }))
  const reasons = { completed: 0, not_planned: 0, duplicate: 0 }
  const issues = new Set<string>()
  const recent = []
  for (const event of events) {
    daily[Math.floor((event.occurredAt - from) / utcDayMs)].count++
    reasons[event.reason]++
    issues.add(event.issueId)
    recent.push({ id: event.id, number: event.number, reason: event.reason, at: event.occurredAt })
  }
  recent.sort((a, b) => b.at - a.at || a.id.localeCompare(b.id))
  return {
    daily,
    reasons,
    issues: issues.size,
    closures: recent.length,
    recent: recent.slice(0, 10),
  }
}
