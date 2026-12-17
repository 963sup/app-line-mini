import { utcDayKey, utcDayMs, utcDayStart } from '../../../../core/time/calendar-day.ts'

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

/** Missing days before the first observation are unknown; coverage gaps and caps remain explicit. */
export function summarizeTraffic(days: ReadonlyArray<TrafficDay>, dates: ReadonlyArray<string>) {
  const byDay = new Map(days.map((day) => [day.day, day]))
  const daily = dates.map((day) => {
    const row = byDay.get(day)
    return {
      day,
      views: row?.visits.length ?? null,
      unique: row ? new Set(row.visits.map((v) => v.visitor)).size : null,
      discussions: row ? row.visits.filter((v) => v.section === 'discussions').length : null,
      limited: row?.limited ?? false,
    }
  })
  const breakdown = daily.flatMap(({ day }) => {
    const row = byDay.get(day)
    if (!row) return []
    function group<T extends string>(visits: Array<Visit>, key: (visit: Visit) => T) {
      const groups = new Map<T, { count: number; ids: Set<string> }>()
      for (const visit of visits) {
        const name = key(visit)
        const bucket = groups.get(name) ?? { count: 0, ids: new Set<string>() }
        bucket.count++
        bucket.ids.add(visit.visitor)
        groups.set(name, bucket)
      }
      return [...groups]
        .map(([itemKey, b]) => ({ key: itemKey, count: b.count, unique: b.ids.size }))
        .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
    }
    return [
      {
        day,
        sources: group(row.visits, (v) => v.source ?? 'unknown').map(({ key, ...r }) => ({
          source: key,
          ...r,
        })),
        sections: group(row.visits, (v) => v.section).map(({ key, ...r }) => ({
          section: key,
          ...r,
        })),
      },
    ]
  })
  const sections = new Map<TrafficSection, number>()
  const sources = new Map<TrafficSource, number>()
  for (const row of breakdown) {
    for (const { source, count } of row.sources)
      sources.set(source, (sources.get(source) ?? 0) + count)
    for (const { section, count } of row.sections)
      sections.set(section, (sections.get(section) ?? 0) + count)
  }
  return {
    daily,
    breakdown,
    sources: [...sources]
      .map(([source, count]) => ({ source, count }))
      .sort((a, b) => b.count - a.count || a.source.localeCompare(b.source)),
    sections: [...sections]
      .map(([section, count]) => ({ section, count }))
      .sort((a, b) => b.count - a.count || a.section.localeCompare(b.section)),
  }
}
