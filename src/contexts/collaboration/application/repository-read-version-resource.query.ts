import { compareCommits } from '../domain/repository-version-control-commit.entity.ts'
import { reachableVersionHistory } from '../domain/repository-version-control-version-insights.service.ts'
import { readVersionControl } from './repository-read-version-control.query.ts'
import type {
  VersionScope,
  VersionStore,
  VersionView,
} from '../ports/outbound/repository-store.out-port.ts'

export type VersionResource =
  | { kind: 'branches' | 'tags' | 'forks' | 'pulls' | 'topics' | 'properties' }
  | { kind: 'branch'; branch: string }
  | { kind: 'commits'; ref?: string }
  | { kind: 'commit'; ref: string }
  | { kind: 'compare'; basehead: string }
  | { kind: 'pull'; pullNumber: string }
  | { kind: 'content'; resourceId: string; ref?: string }
/** Resolve authorized retained resources only; no global lookup or alternate permission policy. */
export function projectVersionResource(view: VersionView, query: VersionResource) {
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
      return branch ? ({ status: 'ok', branch } as const) : missing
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
      return history ? ({ status: 'ok', commits: [...history].reverse() } as const) : missing
    }
    case 'commit': {
      const commit = resolve(query.ref)
      return commit ? ({ status: 'ok', commit } as const) : missing
    }
    case 'compare': {
      const refs = query.basehead.split('...')
      if (refs.length !== 2) return { status: 'invalid' } as const
      const base = resolve(refs[0]),
        head = resolve(refs[1])
      const changes = base && head && compareCommits(base, head)
      return changes ? ({ status: 'ok', changes } as const) : missing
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
      const entry = commit?.snapshot.find((e) => e.resourceId === query.resourceId)
      return entry ? ({ status: 'ok', entry } as const) : missing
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
  const view = await readVersionControl(input.subject, input, store)
  return view.status === 'ok' ? projectVersionResource(view, query) : view
}
