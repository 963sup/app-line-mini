/** Count authored work in current authorized source projections. A document commit counts once,
 * regardless of the number of files. Inherited fork history does not belong to this repository. */
export function contributorRows(
  repositoryId: string,
  issues: ReadonlyArray<{ uid: string; count: number }>,
  commits: ReadonlyArray<{ repositoryId: string; authorId: string }>,
  pulls: ReadonlyArray<{ request: { authorId: string } }>,
) {
  const rows = new Map<
    string,
    { uid: string; issues: number; commits: number; pulls: number; total: number }
  >()
  function add(uid: string, kind: 'issues' | 'commits' | 'pulls', count = 1) {
    if (!uid) return
    const row = rows.get(uid) ?? { uid, issues: 0, commits: 0, pulls: 0, total: 0 }
    row[kind] += count
    row.total += count
    rows.set(uid, row)
  }
  for (const issue of issues) add(issue.uid, 'issues', issue.count)
  for (const commit of commits)
    if (commit.repositoryId === repositoryId) add(commit.authorId, 'commits')
  for (const pull of pulls) add(pull.request.authorId, 'pulls')
  return [...rows.values()].sort((a, b) => b.total - a.total || a.uid.localeCompare(b.uid))
}
