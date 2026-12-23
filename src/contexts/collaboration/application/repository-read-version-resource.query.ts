import { findMergeBase } from '../domain/repository-version-control-merge.service.ts'
import { compareCommits } from '../domain/repository-version-control-commit.entity.ts'
import { reachableVersionHistory } from '../domain/repository-version-control-version-insights.service.ts'
import { readVersionControl } from './repository-read-version-control.query.ts'
import type {
  VersionScope,
  VersionStore,
  VersionView,
} from '../ports/outbound/repository-store.out-port.ts'

export type VersionResource =
  | { kind: 'branches' | 'tags' | 'pulls' | 'topics' | 'properties' }
  | { kind: 'forks'; ranked?: boolean }
  | { kind: 'branch'; branch: string }
  | {
      kind: 'commits'
      ref?: string
      path?: string
      authorId?: string | null
      committerId?: string | null
      since?: number
      until?: number
    }
  | { kind: 'commit'; ref: string; page: number; per_page: number }
  | { kind: 'compare'; basehead: string; page: number; per_page: number; paged: boolean }
  | { kind: 'pull'; pullNumber: string }
  | { kind: 'content'; resourceId: string; ref?: string }
/** Resolve authorized retained resources only; no global lookup or alternate permission policy. */
function projectVersionResource(view: VersionView, query: VersionResource) {
  const missing = { status: 'not-found' } as const
  const resolve = (ref: string) => {
    const branch = view.branches.find((b) => b.name === ref)
    const id = branch
      ? branch.headCommitId
      : (view.tags.find((t) => t.name === ref)?.commitId ?? ref)
    return view.commits.find((c) => c.id === id)
  }
  switch (query.kind) {
    case 'branches':
      return { status: 'ok', branches: view.branches } as const
    case 'branch': {
      const branch = view.branches.find((b) => b.name === query.branch)
      const head = branch && view.commits.find((row) => row.id === branch.headCommitId)
      return branch && head ? ({ status: 'ok', branch, head } as const) : missing
    }
    case 'tags':
      return { status: 'ok', tags: view.tags } as const
    case 'commits': {
      const head = resolve(query.ref ?? view.defaultBranch ?? '')
      if (!head)
        return (!query.ref && !view.defaultBranch) ||
          view.branches.some(
            (branch) =>
              branch.name === (query.ref ?? view.defaultBranch) && branch.headCommitId === null,
          )
          ? ({ status: 'ok', commits: [] } as const)
          : missing
      const history = reachableVersionHistory(view.commits, head.id)
      if (!history) return missing
      const byId = new Map(history.map((commit) => [commit.id, commit]))
      const commits = history
        .filter((commit) => {
          // Local snapshots always bind authorship and submission to the same trusted actor,
          // including merges. Forks and fast-forwards retain the original commit.
          if (query.authorId !== undefined && query.authorId !== commit.authorId) return false
          if (query.committerId !== undefined && query.committerId !== commit.authorId) return false
          if (query.since !== undefined && commit.committedAt <= query.since) return false
          if (query.until !== undefined && commit.committedAt >= query.until) return false
          if (query.path === undefined) return true
          const parent =
            commit.parentId === null ? { ...commit, snapshot: [] } : byId.get(commit.parentId)
          return (
            parent &&
            compareCommits(parent, commit)?.some(
              (change) =>
                (change.kind === 'removed' ? change.before : change.after).resourceId ===
                query.path,
            )
          )
        })
        .reverse()
      return { status: 'ok', commits } as const
    }
    case 'commit': {
      const commit = resolve(query.ref)
      if (!commit) return missing
      const parent =
        commit.parentId === null
          ? { ...commit, snapshot: [] }
          : view.commits.find((c) => c.id === commit.parentId)
      const files = parent && compareCommits(parent, commit)
      if (!files) return missing
      const start = (query.page - 1) * query.per_page
      return { status: 'ok', commit, files: files.slice(start, start + query.per_page) } as const
    }
    case 'compare': {
      const refs = query.basehead.split('...')
      if (refs.length !== 2) return { status: 'invalid' } as const
      const base = resolve(refs[0]),
        head = resolve(refs[1])
      if (!base || !head) return missing
      const left = reachableVersionHistory(view.commits, base.id)
      const right = reachableVersionHistory(view.commits, head.id)
      if (!left || !right) return missing
      const common = findMergeBase(new Map(view.commits.map((c) => [c.id, c])), base, head)
      if (!common) return missing
      const headIds = new Set(right.map((c) => c.id))
      const baseIds = new Set(left.map((c) => c.id))
      const all = right
        .filter((c) => !baseIds.has(c.id))
        .sort((a, b) => a.committedAt - b.committedAt)
      const start = (query.page - 1) * query.per_page
      const commits = query.paged ? all.slice(start, start + query.per_page) : all.slice(-250)
      const files = query.page === 1 ? compareCommits(common, head)?.slice(0, 300) : undefined
      return {
        status: 'ok',
        commits,
        base,
        common,
        head,
        behind: left.filter((c) => !headIds.has(c.id)).length,
        total_commits: all.length,
        ...(files ? { files } : {}),
      } as const
    }
    case 'forks':
      return { status: 'ok', forks: view.forks } as const
    case 'pulls':
      return { status: 'ok', pulls: view.pulls } as const
    case 'pull': {
      const pull = view.pulls.find((p) => p.request.number === Number(query.pullNumber))
      return pull ? ({ status: 'ok', pull } as const) : missing
    }
    case 'content': {
      const commit = resolve(query.ref ?? view.defaultBranch ?? '')
      if (!commit) return missing
      const matches = commit.snapshot.filter((e) => e.resourceId === query.resourceId)
      const entry =
        matches.find((e) => e.kind === 'data') ?? (matches.length === 1 ? matches[0] : undefined)
      return entry ? ({ status: 'ok', entry, commitId: commit.id } as const) : missing
    }
    case 'topics':
      return { status: 'ok', topics: view.metadata.topics, version: view.metadata.version } as const
    case 'properties':
      return {
        status: 'ok',
        properties: view.metadata.properties,
        version: view.metadata.version,
      } as const
  }
}

/** Project a single resource from the same authorized workspace snapshot. */
export async function readVersionResource(
  input: VersionScope,
  query: VersionResource,
  store: Pick<VersionStore, 'read'>,
) {
  const view = await readVersionControl(
    input.subject,
    input,
    store,
    Date.now(),
    query.kind === 'forks' ? (query.ranked ? 'ranked' : 'all') : 'skip',
  )
  return view.status === 'ok' ? projectVersionResource(view, query) : view
}
