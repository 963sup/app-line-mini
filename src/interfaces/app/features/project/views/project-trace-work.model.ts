import type { IssueProjectItem } from '../../../../../contexts/collaboration/contracts/project-client.api.ts'

export type Direction = 'upstream' | 'downstream' | 'parent' | 'children'

/** Shortest path per root and reachable Issue, within the caller's authorized view.
 * Mark truncation only when a previously unseen endpoint would be omitted. */
export function traceWork(
  items: ReadonlyArray<IssueProjectItem>,
  roots: ReadonlyArray<string>,
  direction: Direction,
) {
  const byId = new Map(items.map((item) => [item.issueId, item]))
  const adjacent = new Map<string, Set<IssueProjectItem>>()
  const blocking = direction === 'upstream' || direction === 'downstream'
  const reverse = direction === 'upstream' || direction === 'parent'
  for (const item of items) {
    if (!item.graph) continue
    for (const edge of item.graph.outgoing) {
      const target = byId.get(edge.targetId)
      if (!target?.graph || edge.kind !== (blocking ? 'blocks' : 'sub-issue')) continue
      if (
        blocking &&
        (!item.graph.open ||
          item.closeReason !== null ||
          !target.graph.open ||
          target.closeReason !== null)
      )
        continue
      const [from, to] = reverse ? [edge.targetId, item] : [item.issueId, target]
      const links = adjacent.get(from) ?? new Set<IssueProjectItem>()
      adjacent.set(from, links.add(to))
    }
  }
  const paths: Array<Array<IssueProjectItem>> = []
  let truncated = false
  for (const id of new Set(roots)) {
    const root = byId.get(id)
    if (!root?.graph) continue
    const seen = new Set([id])
    const queue = [[root]]
    for (const path of queue) {
      for (const item of adjacent.get(path[path.length - 1].issueId) ?? []) {
        if (seen.has(item.issueId)) continue
        if (paths.length >= 128) return { paths, truncated: true }
        if (path.length >= 5) {
          truncated = true
          continue
        }
        seen.add(item.issueId)
        const extended = [...path, item]
        paths.push(extended)
        queue.push(extended)
      }
    }
  }
  return { paths, truncated }
}
