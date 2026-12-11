export type DiscussionContribution = {
  authorId?: string
  createdAt?: number
  kind: 'discussion' | 'comment'
}

/** Count creation facts only. Missing legacy metadata cannot establish first participation. */
export function summarizeDiscussionContributions(
  facts: readonly DiscussionContribution[],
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
