import { utcDayKey, utcDayMs, utcDayStart } from '../../../../core/time/calendar-day.ts'
import type { CloseReason } from '../issue/issue.ts'

type PulseActivity = {
  id: string
  issueId: string
  number: number
  occurredAt: number
  type: string
  reason: CloseReason
}

export function pulseWindow(days: 7 | 30, now: number) {
  return { from: utcDayStart(now) - (days - 1) * utcDayMs, until: now + 1 }
}

export function summarizePulse(events: ReadonlyArray<PulseActivity>, from: number, until: number) {
  const daily = Array.from({ length: Math.ceil((until - from) / utcDayMs) }, (_, index) => ({
    date: utcDayKey(from + index * utcDayMs),
    count: 0,
  }))
  const reasons = { completed: 0, not_planned: 0, duplicate: 0 }
  const issues = new Set<string>()
  const recent = []
  for (const event of events) {
    if (event.type !== 'issue.closed' || event.occurredAt < from || event.occurredAt >= until)
      continue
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
