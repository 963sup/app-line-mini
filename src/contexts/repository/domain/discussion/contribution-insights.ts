export type DiscussionContribution = {
  authorId?: string
  createdAt?: number
  kind: 'discussion' | 'comment'
}

/** Count creation facts only. Missing legacy metadata cannot establish first participation. */
export function summarizeDiscussionContributions(
  facts: ReadonlyArray<DiscussionContribution>,
  now: number,
) {
  const dayMs = 86_400_000
  const start = Math.floor(now / dayMs) * dayMs - 13 * dayMs
  const rows = Array.from({ length: 14 }, (_, i) => ({
    day: new Date(start + i * dayMs).toISOString().slice(0, 10),
    discussions: 0,
    comments: 0,
    contributors: new Set<string>(),
    first: 0,
  }))
  const first = new Map<string, number>()
  let unknown = 0
  for (const fact of facts) {
    if (
      !fact.authorId ||
      typeof fact.createdAt !== 'number' ||
      !Number.isFinite(fact.createdAt) ||
      fact.createdAt < 0 ||
      fact.createdAt > now
    ) {
      unknown++
      continue
    }
    first.set(fact.authorId, Math.min(first.get(fact.authorId) ?? Infinity, fact.createdAt))
    if (fact.createdAt < start) continue
    const row = rows[Math.floor((fact.createdAt - start) / dayMs)]
    if (fact.kind === 'discussion') row.discussions++
    else row.comments++
    row.contributors.add(fact.authorId)
  }
  for (const at of first.values())
    if (at >= start && at <= now) rows[Math.floor((at - start) / dayMs)].first++
  return {
    unknown,
    daily: rows.map(({ contributors, ...row }) => ({ ...row, contributors: contributors.size })),
  }
}

/** First recorded activity under current visibility. Never expose actor identifiers. */
export function communityActivity(
  daily: ReadonlyArray<{ day: string }>,
  groups: Record<
    'discussion' | 'issues' | 'pulls',
    ReadonlyArray<{ authorId?: string; createdAt?: number }>
  >,
  now: number,
) {
  const rows = daily.map(({ day }) => ({
    day,
    discussion: 0,
    issues: 0,
    pulls: 0,
    actors: new Set<string>(),
    first: 0,
  }))
  const first = new Map<string, number>()
  const days = new Map(rows.map((row) => [row.day, row]))
  for (const kind of ['discussion', 'issues', 'pulls'] as const) {
    for (const { authorId, createdAt } of groups[kind]) {
      if (
        !authorId ||
        createdAt === undefined ||
        !Number.isFinite(createdAt) ||
        createdAt < 0 ||
        createdAt > now
      )
        continue
      first.set(authorId, Math.min(first.get(authorId) ?? Infinity, createdAt))
      const row = days.get(new Date(createdAt).toISOString().slice(0, 10))
      if (row) {
        row[kind]++
        row.actors.add(authorId)
      }
    }
  }
  for (const at of first.values()) {
    const row = days.get(new Date(at).toISOString().slice(0, 10))
    if (row) row.first++
  }
  return rows.map(({ actors, ...row }) => ({ ...row, contributors: actors.size }))
}
