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
  'settings',
  'other',
] as const
export type TrafficSection = (typeof trafficSections)[number]
export type Visit = { id: string; visitor: string; section: TrafficSection }
export type TrafficDay = { day: string; visits: Visit[]; limited: boolean }
export const trafficDayMs = 86_400_000
export const trafficDay = (at: number) => new Date(at).toISOString().slice(0, 10)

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
        prior.visitor === visit.visitor && prior.section === visit.section ? 'ok' : 'conflict',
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
export function summarizeTraffic(days: readonly TrafficDay[], now: number) {
  const byDay = new Map(days.map((day) => [day.day, day]))
  const start = Math.floor(now / trafficDayMs) * trafficDayMs - 13 * trafficDayMs
  const daily = Array.from({ length: 14 }, (_, i) => {
    const day = trafficDay(start + i * trafficDayMs)
    const row = byDay.get(day)
    return {
      day,
      views: row?.visits.length ?? null,
      unique: row ? new Set(row.visits.map((v) => v.visitor)).size : null,
      discussions: row ? row.visits.filter((v) => v.section === 'discussions').length : null,
      limited: row?.limited ?? false,
    }
  })
  const sections = new Map<TrafficSection, number>()
  for (const row of days)
    if (row.day >= daily[0].day && row.day <= daily.at(-1)!.day)
      for (const visit of row.visits)
        sections.set(visit.section, (sections.get(visit.section) ?? 0) + 1)
  return {
    daily,
    sections: [...sections]
      .map(([section, count]) => ({ section, count }))
      .sort((a, b) => b.count - a.count || a.section.localeCompare(b.section)),
  }
}
