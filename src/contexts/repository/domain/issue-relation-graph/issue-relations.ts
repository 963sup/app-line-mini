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
  const down = new Map<string, Array<string>>()
  const parents = new Map<string, string>()
  for (const edge of edges) {
    const existing = down.get(edge.sourceId) ?? []
    existing.push(edge.targetId)
    down.set(edge.sourceId, existing)
    parents.set(edge.targetId, edge.sourceId)
  }
  if (subIssue && (parents.has(child) || (down.get(parent)?.length ?? 0) >= 100)) return false
  // A Map iterator visits newly discovered keys once. A sub-issue has one
  // path from its root. For blocking edges only reachability matters.
  const reachable = new Map([[child, 0]])
  let deepest = 0
  for (const [id, depth] of reachable) {
    if (id === parent) return false
    deepest = Math.max(deepest, depth)
    for (const successor of down.get(id) ?? []) reachable.set(successor, depth + 1)
  }
  if (!subIssue) return true

  // Count the new edge and both sides of the moved subtree.
  let depth = deepest
  let ancestor: string | undefined = parent
  while (ancestor !== undefined) {
    depth++
    if (depth > 8) return false
    ancestor = parents.get(ancestor)
  }
  return true
}
