export type Publication = Readonly<
  | { kind: 'comments'; body: string; commit_id: string }
  | {
      kind: 'statuses'
      sha: string
      state: 'pending' | 'success' | 'error' | 'failure'
      context: string
      description: string | null
      target_url: string | null
    }
  | {
      kind: 'deployments'
      ref: string
      environment: string
      description: string | null
      task: string
    }
  | {
      kind: 'releases'
      tag_name: string
      target_commitish: string
      name: string
      body: string
      prerelease: boolean
    }
  | {
      kind: 'hooks'
      active: false
      name: 'web'
      events: ReadonlyArray<string>
      config: Readonly<{ url: string; content_type: 'json' }>
    }
>
export type PublicationRecord = Publication &
  Readonly<{
    id: string
    created_at: string
    actor: string
    generation: number
    commit: string | null
  }>
export function retainedCommit(
  view: {
    branches: ReadonlyArray<{ name: string; headCommitId: string | null }>
    tags?: ReadonlyArray<{ name: string; commitId: string }>
    commits: ReadonlyArray<{ id: string }>
  },
  ref: string,
) {
  if (view.commits.some((c) => c.id === ref)) return ref
  const id =
    view.branches.find((b) => b.name === ref)?.headCommitId ??
    view.tags?.find((t) => t.name === ref)?.commitId ??
    ref
  return view.commits.some((c) => c.id === id) ? id : undefined
}
