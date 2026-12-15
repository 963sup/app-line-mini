import type { CloseReason } from '../issue/issue.ts'

type PulseActivity = {
  id: string
  issueId: string
  number: number
  occurredAt: number
  type: string
  reason: CloseReason
}

const dayMs = 86_400_000

export function pulseWindow(days: 7 | 30, now: number) {
  return { from: Math.floor(now / dayMs) * dayMs - (days - 1) * dayMs, until: now + 1 }
}

export function summarizePulse(events: ReadonlyArray<PulseActivity>, from: number, until: number) {
  const daily = Array.from({ length: Math.ceil((until - from) / dayMs) }, (_, index) => ({
    date: new Date(from + index * dayMs).toISOString().slice(0, 10),
    count: 0,
  }))
  const reasons = { completed: 0, not_planned: 0, duplicate: 0 }
  const issues = new Set<string>()
  const recent = []
  for (const event of events) {
    if (event.type !== 'issue.closed' || event.occurredAt < from || event.occurredAt >= until)
      continue
    daily[Math.floor((event.occurredAt - from) / dayMs)].count++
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
