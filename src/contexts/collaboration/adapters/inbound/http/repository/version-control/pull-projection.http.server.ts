import {
  listAddressesForActor,
  publicUsernamesForActor,
} from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import {
  readAddressForActor,
  readVersionResourceForActor,
} from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import {
  publicUserIdentity,
  repositoryIdentity,
  repositoryOwner,
} from '../../../../../contracts/repository-projection.schema.ts'
import { countLineChanges } from '../../../../../contracts/repository-version-resource.schema.ts'
import type { PullView } from '../../../../../contracts/repository-version-resource.schema.ts'

type Actor = Parameters<typeof readAddressForActor>[0]
type Scope = { repositoryId: string; ownerId: string }
const missing = { status: 'not-found' } as const
const iso = (at: number) => new Date(at).toISOString()

export async function pullPage(
  actor: Actor,
  scope: Scope,
  request: Request,
  rows: ReadonlyArray<PullView>,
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
  const names = await publicUsernamesForActor(actor, [...ids])
  function author(id: string) {
    const login = names.get(id)
    return login ? publicUserIdentity(request, login, id) : null
  }
  const targets = [...owners].map(([id, ownerId]) => ({ kind: 'Repository' as const, id, ownerId }))
  async function resolve(
    target: (typeof targets)[number],
    address?: { username: string; slug?: string | null } | null,
  ) {
    if (!address?.slug) return
    const r = await readAddressForActor(actor, { owner: address.username, repo: address.slug })
    if (r.status !== 'ok' || r.id !== target.id || r.owner.id !== target.ownerId) return
    return {
      ...r,
      ...repositoryIdentity(r.id, repositoryOwner(request, r.owner.id, r.owner.login), r.name),
    }
  }
  const repos = new Map<string, NonNullable<Awaited<ReturnType<typeof resolve>>>>()
  for (let offset = 0; offset < targets.length; offset += 8) {
    const batch = targets.slice(offset, offset + 8)
    const resolved = await listAddressesForActor(actor, { subject: actor.subject, targets: batch })
    if (resolved.status !== 'ok') return missing
    const found = await Promise.all(
      batch.map((target, i) => resolve(target, resolved.addresses[i])),
    )
    for (const repo of found) {
      if (!repo) return missing
      repos.set(repo.id, repo)
    }
  }
  function endpoint(ref: PullView['request']['head']) {
    const repo = repos.get(ref.repositoryId)
    if (!repo) return
    return {
      ref: ref.name,
      sha: ref.headCommitId,
      label: repo.owner.login + ':' + ref.name,
      repo: { ...repo, has_downloads: true },
      user: repo.owner,
    }
  }
  const items = []
  const budget = { remaining: 2_000_000 }
  for (const row of rows) {
    const r = row.request
    const user = author(r.authorId),
      base = endpoint(r.base),
      head = endpoint(r.head)
    if (!user || !base || !head) return missing
    const lines = countLineChanges(row.changes, budget)
    if (!lines) return { status: 'limit' } as const
    const url = base.repo.url + '/pulls/' + r.number,
      html_url = base.repo.html_url + '/pull/' + r.number
    const issue_url = base.repo.url + '/issues/' + r.number,
      review_comments_url = url + '/comments',
      review_comment_url = base.repo.url + '/pulls/comments{/number}',
      comments_url = issue_url + '/comments',
      commits_url = url + '/commits',
      statuses_url = head.repo.url + '/statuses/' + encodeURIComponent(head.sha)
    const merged = r.state === 'merged',
      merged_at = merged ? iso(r.mergedAt) : null
    const closed_at = r.state === 'closed' ? iso(r.closedAt) : merged_at
    const comments = r.comments ?? []
    const review_comments = comments.filter((c) => c.resourceId !== undefined).length
    items.push({
      ...row,
      id: r.id,
      node_id: 'PullRequest:' + r.id,
      user,
      base,
      head,
      url,
      html_url,
      issue_url,
      comments_url,
      commits_url,
      review_comments_url,
      review_comment_url,
      statuses_url,
      _links: {
        self: { href: url },
        html: { href: html_url },
        issue: { href: issue_url },
        comments: { href: comments_url },
        commits: { href: commits_url },
        statuses: { href: statuses_url },
        review_comments: { href: review_comments_url },
        review_comment: { href: review_comment_url },
      },
      title: r.title,
      body: r.body ?? null,
      number: r.number,
      state: r.state === 'open' ? 'open' : 'closed',
      created_at: iso(r.createdAt),
      updated_at: r.updatedAt === undefined ? (closed_at ?? iso(r.createdAt)) : iso(r.updatedAt),
      closed_at,
      merged_at,
      merged,
      merged_by: merged ? author(r.mergedBy) : null,
      merge_commit_sha: merged ? r.mergeCommitId : null,
      diff_url: url + '#changes',
      patch_url: url + '#changes',
      assignee: null,
      milestone: null,
      labels: [],
      locked: false,
      auto_merge: null,
      author_association: r.authorId === scope.ownerId ? 'OWNER' : 'NONE',
      draft: r.draft ?? false,
      maintainer_can_modify: r.maintainerCanModify ?? false,
      changed_files: row.changes.length,
      comments: comments.length - review_comments,
      review_comments,
      commits: row.commitCount,
      additions: lines.added,
      deletions: lines.removed,
      mergeable_state: row.mergeable ? 'clean' : 'blocked',
    })
  }
  return { status: 'ok', items } as const
}

export async function pullDetail(actor: Actor, scope: Scope, request: Request, number: number) {
  const value = await readVersionResourceForActor(actor, scope, {
    kind: 'pull',
    pullNumber: String(number),
  })
  if (value.status !== 'ok') return value
  if (!value.pull) return missing
  const page = await pullPage(actor, scope, request, [value.pull])
  return page.status === 'ok' ? { status: 'ok' as const, ...page.items[0], pull: value.pull } : page
}
