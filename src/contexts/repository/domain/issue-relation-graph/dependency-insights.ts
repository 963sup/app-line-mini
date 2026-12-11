export type DependencyEndpoint = {
  repositoryId: string
  ownerId: string
  number: number
  title: string
}
export type DependencyEdge = { source: DependencyEndpoint; target: DependencyEndpoint }

/** Only blocks edges are dependencies. A source blocks a target; the target depends on the source. */
export function summarizeDependencies(repositoryId: string, edges: readonly DependencyEdge[]) {
  return {
    dependencies: edges.filter((edge) => edge.target.repositoryId === repositoryId),
    dependents: edges.filter((edge) => edge.source.repositoryId === repositoryId),
  }
}
