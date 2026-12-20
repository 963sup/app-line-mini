import type {
  TrafficDay,
  TrafficSection,
  TrafficSource,
  Visit,
} from '../domain/repository-insights-traffic.service.ts'

/** Missing days before the first observation are unknown; coverage gaps and caps remain explicit. */
export function dailyTraffic(days: ReadonlyArray<TrafficDay>, dates: ReadonlyArray<string>) {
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
  return { daily, byDay }
}

/** Only the authorized Traffic view computes source and section breakdowns. */
export function summarizeTraffic({ daily, byDay }: ReturnType<typeof dailyTraffic>) {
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
