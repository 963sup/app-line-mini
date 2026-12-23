import { orderedPulls } from '../domain/repository-version-control-order.policy.ts'
import {
  countLineChanges,
  lineChangeBudget,
} from '../domain/repository-version-control-line-changes.service.ts'
import type {
  PullView,
  RepositoryAddress,
  RepositoryAddresses,
} from '../ports/outbound/repository-store.out-port.ts'

type Scope = { ownerId: string; repositoryId: string }
type Page = { page: number; per_page: number }
type Usernames<TActor> = (
  actor: TActor,
  ids: ReadonlyArray<string>,
) => Promise<ReadonlyMap<string, string>>
const missing = { status: 'not-found' } as const

export function selectPullPage(
  rows: ReadonlyArray<PullView>,
  input: Page & {
    state: string
    base?: string
    head?: string
    sort?: string
    direction?: 'asc' | 'desc'
  },
  now: number,
) {
  const matches = rows.filter(
    ({ request: r }) =>
      (input.state === 'all' ||
        (input.state === 'closed' ? r.state !== 'open' : r.state === 'open')) &&
      (!input.base || input.base === r.base.name) &&
      (!input.head || input.head === r.head.name),
  )
  return orderedPulls(matches, input, now).slice(
    (input.page - 1) * input.per_page,
    input.page * input.per_page,
  )
}

type Detail = { status: 'ok'; id: string; owner: { id: string; login: string }; name: string }
export async function readPullPage<TActor extends { subject: string }, TDetail extends Detail>(
  actor: TActor,
  scope: Scope,
  rows: ReadonlyArray<PullView>,
  sources: {
    names: Usernames<TActor>
    addresses: RepositoryAddresses<TActor>
    detail: (
      actor: TActor,
      input: { owner: string; repo: string },
    ) => Promise<TDetail | { status: 'not-found' | 'forbidden' | 'invalid' | 'conflict' }>
  },
) {
  const owners = new Map([[scope.repositoryId, scope.ownerId]])
  const ids = new Set<string>()
  for (const { request: r, headOwnerId } of rows) {
    if (
      r.base.repositoryId !== scope.repositoryId ||
      (owners.has(r.head.repositoryId) && owners.get(r.head.repositoryId) !== headOwnerId)
    )
      return missing
    owners.set(r.head.repositoryId, headOwnerId)
    ids.add(r.authorId)
    if (r.state === 'merged') ids.add(r.mergedBy)
  }
  const names = await sources.names(actor, [...ids])
  const targets = [...owners].map(([id, ownerId]) => ({ kind: 'Repository' as const, id, ownerId }))
  async function resolve(target: (typeof targets)[number], address?: RepositoryAddress | null) {
    if (!address?.slug) return
    const r = await sources.detail(actor, { owner: address.username, repo: address.slug })
    if (r.status !== 'ok' || r.id !== target.id || r.owner.id !== target.ownerId) return
    return r
  }
  const repos = new Map<string, TDetail>()
  for (let offset = 0; offset < targets.length; offset += 8) {
    const batch = targets.slice(offset, offset + 8)
    const resolved = await sources.addresses(actor, { subject: actor.subject, targets: batch })
    if (resolved.status !== 'ok') return missing
    const found = await Promise.all(
      batch.map((target, i) => resolve(target, resolved.addresses[i])),
    )
    for (const repo of found) {
      if (!repo) return missing
      repos.set(repo.id, repo)
    }
  }

  const budget = lineChangeBudget()
  const items = []
  for (const row of rows) {
    if (!names.get(row.request.authorId)) return missing
    const lines = countLineChanges(row.changes, budget)
    if (!lines) return { status: 'limit' } as const
    items.push({ row, lines })
  }
  return { status: 'ok', items, names, repos } as const
}

export async function readRevisionPage<
  TActor,
  TFailure extends { status: 'not-found' | 'forbidden' | 'invalid' | 'conflict' | 'limit' },
>(
  actor: TActor,
  scope: Scope,
  rows: ReadonlyArray<{ authorId: string }>,
  publicUsernamesForActor: Usernames<TActor>,
  publicationsForActor: (
    actor: TActor,
    scope: Scope,
    kind: 'comments',
  ) => Promise<TFailure | { status: 'ok'; records: ReadonlyArray<{ commit?: string | null }> }>,
) {
  const comments = await publicationsForActor(actor, scope, 'comments')
  if (comments.status !== 'ok') return comments
  const names = await publicUsernamesForActor(actor, [...new Set(rows.map((row) => row.authorId))])
  const counts = new Map<string, number>()
  for (const row of comments.records)
    if (row.commit) counts.set(row.commit, (counts.get(row.commit) ?? 0) + 1)
  return { status: 'ok', names, counts } as const
}
