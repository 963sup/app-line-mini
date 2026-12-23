export type Publication = Readonly<
  | {
      kind: 'comments'
      body: string
      commit_id: string
      path?: string
      line?: number
      position?: number
    }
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
      required_contexts?: ReadonlyArray<string>
      payload?: string
      production_environment?: boolean
      transient_environment?: boolean
    }
  | {
      kind: 'releases'
      tag_name: string
      target_commitish: string
      name: string
      body: string
      prerelease: boolean
      generate_release_notes?: true
      make_latest?: 'true' | 'false' | 'legacy'
      discussion_category_name?: string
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
    releaseNotes?: string
    association?: 'OWNER' | 'COLLABORATOR'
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
