/**
 * Checks an edge against the transaction snapshot of all edges of its kind.
 * For reparenting, the snapshot must exclude the edge being replaced.
 * The caller commits accepted changes against the same graph version.
 */
export function permitsIssueRelation(
  edges: ReadonlyArray<{ sourceId: string; targetId: string }>,
  parent: string,
  child: string,
  subIssue: boolean,
) {
  if (parent === child) return false
  const down = new Map<string, Array<string>>()
  const parents = new Map<string, string>()
  for (const edge of edges) {
    const existing = down.get(edge.sourceId) ?? []
    existing.push(edge.targetId)
    down.set(edge.sourceId, existing)
    parents.set(edge.targetId, edge.sourceId)
  }
  if (subIssue && (parents.has(child) || (down.get(parent)?.length ?? 0) >= 100)) return false
  const pending = [{ id: child, depth: 0 }]
  const visited = new Set<string>()
  let deepest = 0
  while (pending.length) {
    const { id, depth } = pending.pop()!
    if (id === parent) return false
    if (visited.has(id)) continue
    visited.add(id)
    deepest = Math.max(deepest, depth)
    for (const successor of down.get(id) ?? []) pending.push({ id: successor, depth: depth + 1 })
  }
  if (!subIssue) return true
  let ancestor = parents.get(parent)
  let ancestors = 0
  while (ancestor && ancestors <= 8) {
    ancestor = parents.get(ancestor)
    ancestors++
  }
  return ancestors + deepest + 1 <= 8
}
