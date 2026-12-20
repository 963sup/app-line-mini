import { utcDayKey, utcDayMs, utcDayStart } from '../../../core/time/time-calendar-day.core.ts'

export const trafficSections = [
  'content',
  'issues',
  'pulls',
  'discussions',
  'contracts',
  'actions',
  'projects',
  'wiki',
  'insights',
  'security',
  'settings',
  'other',
] as const
export type TrafficSection = (typeof trafficSections)[number]
export const trafficSources = ['github', 'line', 'external', 'internal', 'unknown'] as const
export type TrafficSource = (typeof trafficSources)[number]
export type Visit = { source?: TrafficSource; id: string; visitor: string; section: TrafficSection }
export type TrafficDay = { day: string; visits: Array<Visit>; limited: boolean }
const retentionDays = 14

/** A daily bucket leaves the chart at the same UTC boundary where it becomes eligible for expiry. */
export function trafficBucket(now: number) {
  return { day: utcDayKey(now), expiresAt: utcDayStart(now) + retentionDays * utcDayMs }
}

/** Oldest to newest, including the current partial UTC day. */
export function trafficWindow(now: number) {
  const first = utcDayStart(now) - (retentionDays - 1) * utcDayMs
  return Array.from({ length: retentionDays }, (_, i) => utcDayKey(first + i * utcDayMs))
}

/** One authenticated visit per request identity in a UTC day; bounded, no raw actor IDs or URLs. */
export function addVisit(
  current: TrafficDay,
  visit: Visit,
): { day: TrafficDay; status: 'ok' | 'conflict' | 'limit' } {
  const prior = current.visits.find((item) => item.id === visit.id)
  if (prior)
    return {
      day: current,
      status:
        prior.visitor === visit.visitor &&
        prior.section === visit.section &&
        (prior.source ?? 'unknown') === (visit.source ?? 'unknown')
          ? 'ok'
          : 'conflict',
    }
  if (current.visits.length >= 1000) return { day: current, status: 'limit' }
  return {
    day: {
      ...current,
      visits: [...current.visits, visit],
      limited: current.visits.length + 1 >= 1000,
    },
    status: 'ok',
  }
}
