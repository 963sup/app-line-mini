export type DependencyEndpoint = {
  repositoryId: string
  ownerId: string
  number: number
  title: string
  state?: 'open' | 'closed'
}
export type DependencyEdge = { source: DependencyEndpoint; target: DependencyEndpoint }

/** Only blocks edges are dependencies. A source blocks a target; the target depends on the source. */
export function summarizeDependencies(repositoryId: string, edges: ReadonlyArray<DependencyEdge>) {
  return {
    dependencies: edges.filter((edge) => edge.target.repositoryId === repositoryId),
    dependents: edges.filter((edge) => edge.source.repositoryId === repositoryId),
  }
}

/** Only check the visible subgraph. A missing endpoint is never evidence of deletion. */
export function reviewDependencies(edges: ReadonlyArray<DependencyEdge>) {
  const key = (e: DependencyEndpoint) => JSON.stringify([e.repositoryId, e.number])
  const unique = [...new Map(edges.map((e) => [key(e.source) + key(e.target), e])).values()]
  const next = new Map<string, Array<string>>()
  for (const e of unique) {
    const id = key(e.source)
    next.set(id, [...(next.get(id) ?? []), key(e.target)])
  }
  return unique.flatMap((edge) => {
    const todo = [key(edge.target)],
      seen = new Set<string>()
    while (todo.length) {
      const id = todo.pop()!
      if (seen.has(id)) continue
      seen.add(id)
      todo.push(...(next.get(id) ?? []))
    }
    const cycle = seen.has(key(edge.source))
    const blocked = edge.source.state === 'open' && edge.target.state === 'open'
    return cycle || blocked ? [{ edge, cycle, blocked }] : []
  })
}

/** An authorized repository can disclose only its own Issue, with unknown legacy state left absent. */
export function dependencyEndpoint(
  repositoryId: string,
  ownerId: string,
  issue:
    | { repositoryId: string; title: string; number: number; closeReason?: string | null }
    | undefined,
): DependencyEndpoint | undefined {
  if (!issue || issue.repositoryId !== repositoryId) return
  const endpoint = { repositoryId, ownerId, number: issue.number, title: issue.title }
  if (issue.closeReason === undefined) return endpoint
  return { ...endpoint, state: issue.closeReason === null ? 'open' : 'closed' }
}
