import { compareCommits, isAncestor, type Commit } from './commit.ts'

/** Statistics use only the retained, reachable history of the selected branch. */
export function summarizeVersionHistory(commits: readonly Commit[], headId: string) {
  const map = new Map(commits.map((commit) => [commit.id, commit]))
  const head = map.get(headId)
  if (!head || !isAncestor(map, head.rootRepositoryId, head.id, head.id)) return undefined
  const weeks = new Map<
    number,
    { week: number; count: number; added: number; modified: number; removed: number }
  >()
  const authors = new Map<string, number>()
  let cursor: Commit | undefined = head
  while (cursor) {
    const date = new Date(cursor.committedAt)
    const week = Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() - date.getUTCDay(),
    )
    const row = weeks.get(week) ?? { week, count: 0, added: 0, modified: 0, removed: 0 }
    row.count++
    const parent: Commit | undefined = cursor.parentId ? map.get(cursor.parentId) : undefined
    if (parent) {
      for (const change of compareCommits(parent, cursor) ?? []) row[change.kind]++
    } else row.added += cursor.snapshot.length
    weeks.set(week, row)
    authors.set(cursor.authorId, (authors.get(cursor.authorId) ?? 0) + 1)
    cursor = parent
  }
  return {
    weeks: [...weeks.values()].sort((a, b) => a.week - b.week),
    authors: [...authors]
      .map(([id, count]) => ({ id, count }))
      .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id)),
  }
}
