type Entry = { name: string; id: string }

/** Hidden counts stay hidden, even when their ranking ties a visible zero. */
export function rankPopularRepositories(rows: ReadonlyArray<Entry & { count: number | null }>) {
  return [...rows]
    .sort(
      (a, b) =>
        (b.count ?? 0) - (a.count ?? 0) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id),
    )
    .slice(0, 6)
}

export function compareStarredRepositories(a: Entry, b: Entry) {
  return a.name.toLowerCase().localeCompare(b.name.toLowerCase()) || a.id.localeCompare(b.id)
}

type Recent = { modifiedAt?: number | null; name: string }
export function compareRepositoryActivity(a: Recent, b: Recent) {
  return (b.modifiedAt ?? 0) - (a.modifiedAt ?? 0) || a.name.localeCompare(b.name)
}

export function activityWindow(now: number) {
  const dayMs = 86_400_000
  const length = 30
  const until = (Math.floor(now / dayMs) + 1) * dayMs
  return { until, from: until - length * dayMs, dayMs, length }
}
