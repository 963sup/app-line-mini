import type { listAssigneesContract } from '../../../../../contracts/repository-relation-list-assignees.contract.ts'
import type { listTeamsContract } from '../../../../../contracts/repository-relation-list-teams.contract.ts'
import type { listEventsContract } from '../../../../../contracts/repository-relation-list-events.contract.ts'
import type { listIssueEventsContract } from '../../../../../contracts/repository-relation-list-issue-events.contract.ts'
import type { readLanguagesContract } from '../../../../../contracts/repository-relation-read-languages.contract.ts'
import type { readArchiveContract } from '../../../../../contracts/repository-relation-read-archive.contract.ts'
import type { mergeBranchesContract } from '../../../../../contracts/repository-relation-merge-branches.contract.ts'
import type { listNotificationsContract } from '../../../../../contracts/repository-relation-list-notifications.contract.ts'
import type { readSubscriptionContract } from '../../../../../contracts/repository-relation-read-subscription.contract.ts'
import type { updateSubscriptionContract } from '../../../../../contracts/repository-relation-update-subscription.contract.ts'
import type { deleteSubscriptionContract } from '../../../../../contracts/repository-relation-delete-subscription.contract.ts'
import type { listDownloadsContract } from '../../../../../contracts/repository-relation-list-downloads.contract.ts'
import type { listRevisionCommentsContract } from '../../../../../contracts/repository-relation-list-revision-comments.contract.ts'
import type { listCommitCommentsContract } from '../../../../../contracts/repository-relation-list-commit-comments.contract.ts'
import type { createCommitCommentContract } from '../../../../../contracts/repository-relation-create-commit-comment.contract.ts'
import type { listStatusesContract } from '../../../../../contracts/repository-relation-list-statuses.contract.ts'
import type { createStatusContract } from '../../../../../contracts/repository-relation-create-status.contract.ts'
import type { listHooksContract } from '../../../../../contracts/repository-relation-list-hooks.contract.ts'
import type { createHookContract } from '../../../../../contracts/repository-relation-create-hook.contract.ts'
import type { listDeploymentsContract } from '../../../../../contracts/repository-relation-list-deployments.contract.ts'
import type { createDeploymentContract } from '../../../../../contracts/repository-relation-create-deployment.contract.ts'
import type { listReleasesContract } from '../../../../../contracts/repository-relation-list-releases.contract.ts'
import type { createReleaseContract } from '../../../../../contracts/repository-relation-create-release.contract.ts'
import type * as v from 'valibot'
import { snapshotTar } from './snapshot-tar.http.server.ts'
import { zipSync } from 'fflate'
import {
  listIssuesForActor,
  manageAccessForActor,
  manageVersionControlForActor,
  publicationsForActor,
  readInboxForActor,
  readVersionControlForActor,
  repositorySubscriptionForActor,
} from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import {
  listAddressesForActor,
  listMyAccountsForActor,
  publicUsernamesForActor,
  readPublicProfileForActor,
} from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import {
  publicUserIdentity,
  repositoryPaths,
  snapshotLanguages,
} from '../../../../../contracts/repository-projection.schema.ts'
import {
  publicationIdentity,
  retainedCommit,
} from '../../../../../contracts/repository-relation.schema.ts'
import { isInputRecord } from '../../../../../../../core/operation/operation-record.core.ts'
import type { RepositoryRoute } from './resolve-repository.http.server.ts'
import { revisionPage } from '../version-control/revision-projection.http.server.ts'
import { issueActors, issueResource } from '../issue/issue-resource.http.server.ts'
import { pullPage } from '../version-control/pull-projection.http.server.ts'
import { relatedRepository } from './read-address.http.server.ts'
import { pageOf } from './collection-query.http.server.ts'

type ListAssignees = v.InferOutput<typeof listAssigneesContract.input>
type ListTeams = v.InferOutput<typeof listTeamsContract.input>
type ListEvents = v.InferOutput<typeof listEventsContract.input>
type ListIssueEvents = v.InferOutput<typeof listIssueEventsContract.input>
type ReadLanguages = v.InferOutput<typeof readLanguagesContract.input>
type ReadArchive = v.InferOutput<typeof readArchiveContract.input>
type MergeBranches = v.InferOutput<typeof mergeBranchesContract.input>
type ListNotifications = v.InferOutput<typeof listNotificationsContract.input>
type ReadSubscription = v.InferOutput<typeof readSubscriptionContract.input>
type UpdateSubscription = v.InferOutput<typeof updateSubscriptionContract.input>
type DeleteSubscription = v.InferOutput<typeof deleteSubscriptionContract.input>
type ListDownloads = v.InferOutput<typeof listDownloadsContract.input>
type ListCommitComments = v.InferOutput<typeof listCommitCommentsContract.input>
type CreateCommitComment = v.InferOutput<typeof createCommitCommentContract.input>
type ListStatuses = v.InferOutput<typeof listStatusesContract.input>
type CreateStatus = v.InferOutput<typeof createStatusContract.input>
type ListHooks = v.InferOutput<typeof listHooksContract.input>
type CreateHook = v.InferOutput<typeof createHookContract.input>
type ListDeployments = v.InferOutput<typeof listDeploymentsContract.input>
type CreateDeployment = v.InferOutput<typeof createDeploymentContract.input>
type ListReleases = v.InferOutput<typeof listReleasesContract.input>
type CreateRelease = v.InferOutput<typeof createReleaseContract.input>
type Actor = Parameters<typeof publicationsForActor>[0]
type Scope = { ownerId: string; repositoryId: string }
type Publication = NonNullable<Parameters<typeof publicationsForActor>[3]>['fields']
type Row = Extract<
  Awaited<ReturnType<typeof publicationsForActor>>,
  { status: 'ok' }
>['records'][number]
type Result<T> = (
  actor: Actor,
  scope: Scope,
  input: T,
  request: Request,
  route: RepositoryRoute,
) => Promise<
  | { status: 'ok'; data: unknown }
  | { status: 'not-found' | 'forbidden' | 'invalid' | 'conflict' | 'limit' | 'unauthenticated' }
>
const ok = (data: unknown) => ({ status: 'ok', data }) as const
const missing = { status: 'not-found' } as const
const conflict = { status: 'conflict' } as const
const invalid = { status: 'invalid' } as const
const root = (route: RepositoryRoute) => repositoryPaths(route.owner, route.repo).url
const iso = (at: number) => new Date(at).toISOString()
export function relationInput(request: Request, body: unknown, path: Record<string, string>) {
  const params = new URL(request.url).searchParams
  if (
    !isInputRecord(body) ||
    params.size !== (request.method === 'GET' ? Object.keys(body).length : 0) ||
    Object.keys(path).some((key) => Object.hasOwn(body, key))
  )
    throw Error('Ambiguous relation')
  return { ...body, ...path }
}
export function renderRelation(value: unknown) {
  if (!isInputRecord(value) || value.status !== 'ok') throw Error('Invalid projection')
  const headers = { 'cache-control': 'private, no-store' }
  if (typeof value.location === 'string')
    return new Response(null, { status: 302, headers: { ...headers, location: value.location } })
  if (value.archive instanceof Uint8Array)
    return new Response(new Uint8Array(value.archive), {
      headers: {
        ...headers,
        'content-type': value.tar ? 'application/gzip' : 'application/zip',
        'content-disposition': value.tar
          ? 'attachment; filename="snapshot.tar.gz"'
          : 'attachment; filename="snapshot.zip"',
      },
    })
  return Response.json(value.languages, { headers })
}
function version(actor: Actor, scope: Scope) {
  return readVersionControlForActor(actor, { ...scope, subject: actor.subject })
}
export const readArchiveResult: (
  ...args: [...Parameters<Result<ReadArchive>>, format?: 'zipball' | 'tarball']
) => ReturnType<Result<ReadArchive>> = async (
  actor,
  scope,
  input,
  _request,
  route,
  format = 'zipball',
) => {
  const view = await version(actor, scope)
  if (view.status !== 'ok') return view
  const sha = retainedCommit(view, input.ref)
  const commit = view.commits.find((c) => c.id === sha)
  if (!commit) return missing
  if (!input.download)
    return ok({
      status: 'ok',
      location: root(route) + '/' + format + '/' + encodeURIComponent(commit.id) + '?download=1',
    })
  const files: Record<string, Uint8Array> = Object.create(null)
  for (const entry of commit.snapshot) {
    if (
      entry.kind !== 'data' ||
      entry.resourceId
        .split(/[\\/]/)
        .some(
          (part) =>
            !part || part === '.' || part === '..' || part.includes(':') || part.includes('\0'),
        ) ||
      Object.hasOwn(files, entry.resourceId)
    )
      return conflict
    files[entry.resourceId] = new TextEncoder().encode(entry.content)
  }
  if (format === 'tarball') {
    const archive = snapshotTar(files)
    return archive ? ok({ status: 'ok', archive, tar: true }) : conflict
  }
  return ok({ status: 'ok', archive: zipSync(files, { level: 1 }) })
}
export const readLanguagesResult: Result<ReadLanguages> = async (actor, scope) => {
  const view = await version(actor, scope)
  if (view.status !== 'ok') return view
  const sha = view.branches.find((b) => b.name === view.defaultBranch)?.headCommitId
  const languages = snapshotLanguages(view.commits.find((c) => c.id === sha)?.snapshot ?? [])
  return ok({ status: 'ok', languages })
}
async function directory(actor: Actor, scope: Scope) {
  return manageAccessForActor(actor, { ...scope, action: 'inspect-direct' })
}
export const listAssigneesResult: Result<ListAssignees> = async (actor, scope, input, request) => {
  const result = await directory(actor, scope)
  if (result.status !== 'ok') return { status: result.status }
  if (!('effectiveAccess' in result) || !result.effectiveAccess) return missing
  const ids = [...new Set([...result.owners, ...result.effectiveAccess.map((x) => x.uid)])]
  const names = await publicUsernamesForActor(actor, ids)
  return ok(
    pageOf(
      ids.flatMap((id) => {
        const login = names.get(id)
        return login ? [publicUserIdentity(request, login, id)] : []
      }),
      input,
    ),
  )
}
export const listTeamsResult: Result<ListTeams> = async (actor, scope, input, request, route) => {
  const result = await directory(actor, scope)
  if (result.status !== 'ok') return { status: result.status }
  if (!('effectiveAccess' in result) || !result.effectiveAccess) return missing
  const grants = pageOf(result.teams, input)
  if (!grants.length) return ok([])
  const account = await listMyAccountsForActor(actor, { accountId: scope.ownerId })
  if (account.status !== 'ok') return missing
  const teams = new Map(
    account.teams.filter((t) => t.ownerAccountId === scope.ownerId).map((t) => [t.id, t]),
  )
  const ids = [
    ...new Set(
      grants.flatMap(({ id }) => {
        const parent = teams.get(id)?.parentTeamId
        return parent ? [id, parent] : [id]
      }),
    ),
  ]
  const slugs = new Map<string, string>()
  for (let offset = 0; offset < ids.length; offset += 100) {
    const batch = ids.slice(offset, offset + 100)
    if (!batch.every((id) => teams.has(id) && id.startsWith(scope.ownerId + '/'))) return missing
    const resolved = await listAddressesForActor(actor, {
      subject: actor.subject,
      targets: batch.map((id) => ({
        kind: 'Team' as const,
        ownerId: scope.ownerId,
        id: id.slice(scope.ownerId.length + 1),
      })),
    })
    if (resolved.status !== 'ok') return missing
    for (const [idx, id] of batch.entries()) {
      const address = resolved.addresses[idx]
      if (!address?.slug || address.username !== route.owner) return missing
      slugs.set(id, address.slug)
    }
  }
  function present(id: string, permission?: string) {
    const team = teams.get(id),
      slug = slugs.get(id)
    if (!team || !slug) return
    const path = '/orgs/' + encodeURIComponent(route.owner) + '/teams/' + encodeURIComponent(slug)
    const url = new URL('/api' + path, request.url).href
    return {
      id,
      node_id: 'Team:' + id,
      name: team.name,
      slug,
      url,
      description: team.description ?? null,
      type: 'organization',
      html_url: new URL(path, request.url).href,
      members_url: url + '/members{/member}',
      repositories_url: url + '/repos',
      permission:
        permission ??
        (team.defaultRepositoryRole === 'write'
          ? 'push'
          : team.defaultRepositoryRole === 'admin'
            ? 'admin'
            : 'pull'),
    }
  }
  return ok(
    grants.map(({ id, role }) => {
      const parent = teams.get(id)?.parentTeamId
      return { ...present(id, role), parent: parent ? present(parent) : null }
    }),
  )
}
export const listEventsResult: Result<ListEvents> = async (actor, scope, input, request, route) => {
  const view = await version(actor, scope)
  if (view.status !== 'ok') return view
  const issues = await listIssuesForActor(actor, { ...scope, classification: { counts: true } })
  if (issues.status !== 'ok') return issues
  const repo = await relatedRepository(actor, scope, request, route)
  if (!repo) return missing
  const rows = [
    ...view.commits.map((commit) => ({
      type: 'PushEvent' as const,
      id: 'commit:' + commit.id,
      at: commit.committedAt,
      author: commit.authorId,
      commit,
    })),
    ...view.pulls.map((pull) => ({
      type: 'PullRequestEvent' as const,
      id: 'pull:' + pull.request.id,
      at: pull.request.createdAt,
      author: pull.request.authorId,
      pull,
    })),
    ...issues.issues.flatMap((issue) =>
      issue.createdAt === undefined || !issue.createdBy
        ? []
        : [
            {
              type: 'IssuesEvent' as const,
              id: 'issue:' + issue.id,
              at: issue.createdAt,
              author: issue.createdBy,
              issue,
            },
          ],
    ),
  ].sort((a, b) => b.at - a.at || a.id.localeCompare(b.id))
  const names = await publicUsernamesForActor(
    actor,
    rows.map((r) => r.author),
  )
  const page = pageOf(
    rows.filter((r) => names.has(r.author)),
    input,
  )
  const pulls = page.flatMap((r) => (r.type === 'PullRequestEvent' ? [r.pull] : []))
  const details = pulls.length
    ? await pullPage(actor, scope, request, pulls)
    : { status: 'ok' as const, items: [] }
  if (details.status !== 'ok') return details
  const actors = await issueActors(
    request,
    page.flatMap((r) => (r.type === 'IssuesEvent' ? [r.issue] : [])),
  )
  const events = []
  for (const row of page) {
    const name = names.get(row.author)
    if (!name) continue
    const common = {
      id: row.id,
      type: row.type,
      actor: publicUserIdentity(request, name, row.author),
      repo: { id: repo.id, name: repo.full_name, url: repo.url },
      public: !repo.private,
      created_at: iso(row.at),
    }
    if (row.type === 'PushEvent') {
      const c = row.commit
      events.push({
        ...common,
        sha: c.id,
        payload: {
          repository_id: scope.repositoryId,
          push_id: c.id,
          ref: c.id,
          head: c.id,
          before: c.parentId ?? '',
        },
      })
    } else if (row.type === 'PullRequestEvent') {
      const p = details.items.find((item) => item.number === row.pull.request.number)
      if (!p) return missing
      events.push({
        ...common,
        issue_number: p.number,
        payload: { action: 'opened', number: p.number, pull_request: p },
      })
    } else {
      events.push({
        ...common,
        issue_number: row.issue.number,
        payload: { action: 'opened', issue: issueResource(request, route, row.issue, actors) },
      })
    }
  }
  return ok(events)
}
export const listIssueEventsResult: Result<ListIssueEvents> = async (
  actor,
  scope,
  input,
  request,
  route,
) => {
  const rows = await publicationsForActor(actor, scope, 'issue-events')
  if (rows.status !== 'ok') return rows
  const events = pageOf(rows.events, input)
  const names = await publicUsernamesForActor(actor, [
    ...new Set(events.flatMap((e) => (e.actorId ? [e.actorId] : []))),
  ])
  return ok(
    events.map(({ actorId, ...event }) => {
      const login = actorId && names.get(actorId)
      return {
        ...event,
        event: event.type,
        actor: actorId && login ? publicUserIdentity(request, login, actorId) : null,
        commit_id: null,
        commit_url: null,
        url: root(route) + '/issues/events/' + encodeURIComponent(event.id),
        node_id: 'IssueEvent:' + scope.repositoryId + ':' + encodeURIComponent(event.id),
      }
    }),
  )
}
export const listNotificationsResult: Result<ListNotifications> = async (
  actor,
  scope,
  input,
  request,
  route,
) => {
  const repository = await relatedRepository(actor, scope, request, route)
  if (!repository) return missing
  const notices = []
  let cursor
  do {
    const page = await readInboxForActor(actor, {
      subject: actor.subject,
      repositoryId: scope.repositoryId,
      view: input.is_done === 'true' ? 'done' : 'inbox',
      unread: input.all !== 'true',
      cursor,
    })
    if (page.status !== 'ok') return page
    for (const n of page.notices) {
      if (
        n.repositoryId !== scope.repositoryId ||
        n.ownerId !== scope.ownerId ||
        (input.participating === 'true' && !n.resourceSubscribed) ||
        (input.since && n.occurredAt <= Date.parse(input.since)) ||
        (input.before && n.occurredAt >= Date.parse(input.before))
      )
        continue
      const url = new URL(
        '/api/notifications/threads/' + encodeURIComponent(n.threadId),
        request.url,
      ).href
      const collection =
        n.resourceKind === 'pull'
          ? 'pulls'
          : n.resourceKind === 'discussion'
            ? 'discussions'
            : 'issues'
      const subjectUrl = new URL(root(route) + '/' + collection + '/' + n.number, request.url).href
      notices.push({
        id: n.threadId,
        repository,
        url,
        subscription_url: url + '/subscription',
        last_read_at: n.lastReadAt === undefined ? null : iso(n.lastReadAt),
        reason: n.reason ?? 'subscribed',
        unread: !n.read,
        updated_at: iso(n.occurredAt),
        subject: {
          title: n.title,
          url: subjectUrl,
          latest_comment_url: subjectUrl + '#latest-comment',
          type:
            n.resourceKind === 'pull'
              ? 'PullRequest'
              : n.resourceKind === 'discussion'
                ? 'Discussion'
                : 'Issue',
        },
      })
    }
    cursor = page.nextCursor ?? undefined
  } while (cursor && notices.length < input.page * input.per_page)
  return ok(pageOf(notices, input))
}
async function watch(
  actor: Actor,
  scope: Scope,
  route: RepositoryRoute,
  request: Request,
  subscribed?: boolean,
) {
  const result = await repositorySubscriptionForActor(actor, {
    ...scope,
    subject: actor.subject,
    policy: subscribed === undefined ? undefined : { mode: subscribed ? 'all' : 'participating' },
  })
  if (result.status !== 'ok') return result
  if (request.method === 'DELETE') return ok({ status: 'ok' })
  if (result.since === undefined) return missing
  const repositoryUrl = new URL(root(route), request.url).href
  return ok({
    status: 'ok',
    subscribed: result.watching,
    ignored: false,
    reason: null,
    created_at: iso(result.since),
    url: repositoryUrl + '/subscription',
    repository_url: repositoryUrl,
  })
}
export const readSubscriptionResult: Result<ReadSubscription> = (
  actor,
  scope,
  _input,
  request,
  route,
) => watch(actor, scope, route, request)
export const updateSubscriptionResult: Result<UpdateSubscription> = (
  actor,
  scope,
  input,
  request,
  route,
) => watch(actor, scope, route, request, input.subscribed)
export const deleteSubscriptionResult: Result<DeleteSubscription> = (
  actor,
  scope,
  _input,
  request,
  route,
) => watch(actor, scope, route, request, false)
export const mergeBranchesResult: Result<MergeBranches> = async (
  actor,
  scope,
  input,
  request,
  route,
) => {
  const view = await version(actor, scope)
  if (view.status !== 'ok') return view
  const candidates = view.pulls.filter(
    ({ request: r }) =>
      r.base.name === input.base &&
      r.head.name === input.head &&
      r.head.repositoryId === scope.repositoryId &&
      r.state === 'open',
  )
  if (candidates.length !== 1) return conflict
  const pull = candidates[0].request
  if (input.commit_message !== undefined && input.commit_message !== pull.title) return invalid
  const result = await manageVersionControlForActor(actor, {
    ...scope,
    subject: actor.subject,
    action: 'merge-pull',
    number: pull.number,
    expectedRevision: pull.revision ?? 1,
    requestId: input.requestId,
  })
  if (result.status !== 'ok') return result
  const current = await version(actor, scope)
  if (current.status !== 'ok') return current
  const revision = current.commits.find((c) => c.id === result.commitId)
  if (!revision) return missing
  const page = await revisionPage(actor, scope, request, route, [revision])
  if (page.status !== 'ok') return page
  return ok({ status: 'ok', ...page.items[0] })
}
async function project(
  actor: Actor,
  request: Request,
  route: RepositoryRoute,
  repositoryId: string,
  rows: ReadonlyArray<Row>,
) {
  const ids = [
    ...new Set(
      rows.flatMap((row) =>
        row.kind === 'comments' || row.kind === 'deployments' || row.kind === 'releases'
          ? [row.actor]
          : [],
      ),
    ),
  ]
  const names = ids.length ? await publicUsernamesForActor(actor, ids) : undefined
  return rows.map((row) => {
    const login = names?.get(row.actor)
    const user = login ? publicUserIdentity(request, login, row.actor) : null
    const url = root(route) + '/' + row.kind + '/' + encodeURIComponent(row.id)
    const { node_id, updated_at, ...base } = publicationIdentity(repositoryId, row)
    switch (row.kind) {
      case 'hooks':
        return {
          ...base,
          updated_at,
          url,
          type: 'Repository',
          test_url: url + '/tests',
          ping_url: url + '/pings',
          last_response: { code: null, status: null, message: null },
          active: row.active,
          name: row.name,
          events: row.events,
          config: row.config,
        }
      case 'deployments':
        return {
          ...base,
          node_id,
          updated_at,
          repository_url: root(route),
          url,
          statuses_url: url + '/statuses',
          creator: user,
          payload: row.payload ?? '',
          transient_environment: row.transient_environment ?? false,
          production_environment:
            row.production_environment ?? ['production', 'prod'].includes(row.environment),
          ref: row.ref,
          environment: row.environment,
          task: row.task,
          description: row.description,
          sha: row.commit,
        }
      case 'releases':
        if (!user) return null
        return {
          url,
          author: user,
          html_url:
            repositoryPaths(route.owner, route.repo).html_url +
            '/releases/tag/' +
            encodeURIComponent(row.tag_name),
          tarball_url: root(route) + '/tarball/' + encodeURIComponent(row.commit ?? ''),
          assets_url: url + '/assets',
          upload_url: url + '/assets{?name,label}',
          assets: [],
          ...base,
          node_id,
          tag_name: row.tag_name,
          ...(row.make_latest && { make_latest: row.make_latest }),
          ...(row.discussion_category_name && {
            discussion_category_name: row.discussion_category_name,
            discussion_url:
              repositoryPaths(route.owner, route.repo).html_url +
              '/discussions?category=' +
              encodeURIComponent(row.discussion_category_name),
          }),
          target_commitish: row.target_commitish || row.commit,
          name: row.name,
          body: [row.body, row.releaseNotes].filter(Boolean).join('\n\n'),
          draft: false,
          prerelease: row.prerelease,
          published_at: base.created_at,
          zipball_url: root(route) + '/zipball/' + encodeURIComponent(row.commit ?? ''),
        }
      case 'comments':
        return {
          ...base,
          node_id,
          updated_at,
          body: row.body,
          commit_id: row.commit,
          url,
          html_url:
            repositoryPaths(route.owner, route.repo).html_url +
            '/commit/' +
            encodeURIComponent(row.commit ?? '') +
            '#commitcomment-' +
            encodeURIComponent(row.id),
          user,
          position: row.position ?? null,
          line: row.line ?? null,
          path: row.path ?? null,
          author_association: row.association ?? 'NONE',
        }
    }
  })
}
async function save(
  actor: Actor,
  scope: Scope,
  route: RepositoryRoute,
  request: Request,
  requestId: string,
  fields: Publication,
) {
  if (
    fields.kind === 'releases' &&
    !(await publicUsernamesForActor(actor, [actor.subject])).get(actor.subject)
  )
    return missing
  const value = await publicationsForActor(actor, scope, fields.kind, { requestId, fields })
  if (value.status !== 'ok') return value
  const [item] = await project(actor, request, route, scope.repositoryId, value.records)
  return item ? ok({ status: 'ok', ...item }) : missing
}
export const createCommitCommentResult: Result<CreateCommitComment> = (
  actor,
  scope,
  x,
  request,
  route,
) =>
  save(actor, scope, route, request, x.requestId, {
    kind: 'comments',
    commit_id: x.commit_sha,
    ...(x.path && { path: x.path }),
    ...(x.line !== undefined && { line: x.line }),
    ...(x.position !== undefined && { position: x.position }),
    body: x.body,
  })
type StatusRow = Extract<Row, { kind: 'statuses' }>

async function projectStatuses(
  actor: Actor,
  request: Request,
  route: RepositoryRoute,
  repositoryId: string,
  rows: ReadonlyArray<StatusRow>,
) {
  if (!rows.length) return []
  const names = await publicUsernamesForActor(
    actor,
    rows.map((row) => row.actor),
  )
  const creators = new Map(
    await Promise.all(
      [...names].map(async ([id, login]) => {
        const profile = await readPublicProfileForActor(actor, {
          subject: actor.subject,
          profileId: id,
        })
        if (profile.status !== 'ok') return [id, null] as const
        const identity = publicUserIdentity(request, login, id)
        return [
          id,
          { ...identity, avatar_url: profile.profile.avatarUrl ?? identity.avatar_url },
        ] as const
      }),
    ),
  )
  return rows.map((row) => {
    const creator = creators.get(row.actor) ?? null
    const sha = row.commit
    if (sha === null) throw Error('Status is missing its retained revision')
    return {
      ...publicationIdentity(repositoryId, row),
      url: new URL(root(route) + '/statuses/' + encodeURIComponent(sha), request.url).href,
      avatar_url: creator?.avatar_url ?? null,
      creator,
      state: row.state,
      context: row.context,
      description: row.description,
      target_url: row.target_url,
      sha,
    }
  })
}

export const createStatusResult: Result<CreateStatus> = async (actor, scope, x, request, route) => {
  const value = await publicationsForActor(actor, scope, 'statuses', {
    requestId: x.requestId,
    fields: {
      kind: 'statuses',
      sha: x.sha,
      state: x.state,
      context: x.context,
      description: x.description,
      target_url: x.target_url,
    },
  })
  if (value.status !== 'ok') return value
  const row = value.records.at(0)
  if (row?.kind !== 'statuses') throw Error('Unexpected status publication')
  const [status] = await projectStatuses(actor, request, route, scope.repositoryId, [row])
  return ok({ status: 'ok', ...status })
}
export const createDeploymentResult: Result<CreateDeployment> = (actor, scope, x, request, route) =>
  save(actor, scope, route, request, x.requestId, {
    kind: 'deployments',
    ref: x.ref,
    task: x.task,
    ...(x.required_contexts !== undefined && { required_contexts: x.required_contexts }),
    ...(x.payload !== undefined && { payload: x.payload }),
    ...(x.production_environment !== undefined && {
      production_environment: x.production_environment,
    }),
    ...(x.transient_environment !== undefined && {
      transient_environment: x.transient_environment,
    }),
    environment: x.environment,
    description: x.description,
  })
export const createReleaseResult: Result<CreateRelease> = (actor, scope, x, request, route) =>
  save(actor, scope, route, request, x.requestId, {
    kind: 'releases',
    tag_name: x.tag_name,
    ...(x.discussion_category_name && { discussion_category_name: x.discussion_category_name }),
    ...(x.generate_release_notes && { generate_release_notes: true }),
    ...(x.make_latest && { make_latest: x.make_latest }),
    target_commitish: x.target_commitish ?? '',
    name: x.name ?? x.tag_name,
    body: x.body,
    prerelease: x.prerelease,
  })
export const createHookResult: Result<CreateHook> = (actor, scope, x, request, route) =>
  save(actor, scope, route, request, x.requestId, {
    kind: 'hooks',
    name: x.name,
    events: x.events,
    active: x.active,
    config: x.config,
  })
async function list(
  actor: Actor,
  scope: Scope,
  route: RepositoryRoute,
  request: Request,
  kind: Publication['kind'],
  page: { page: number; per_page: number },
  filter: (row: Row) => boolean = () => true,
  ascending = false,
) {
  const result = await publicationsForActor(actor, scope, kind)
  if (result.status !== 'ok') return result
  const rows = result.records.filter(filter)
  if (kind === 'releases') {
    const latest = rows.findIndex(
      (r) => r.kind === 'releases' && !r.prerelease && r.make_latest !== 'false',
    )
    if (latest > 0) rows.unshift(...rows.splice(latest, 1))
  }
  if (ascending) rows.reverse()
  const items = await project(actor, request, route, scope.repositoryId, pageOf(rows, page))
  return items.includes(null) ? missing : ok(items)
}
export const listHooksResult: Result<ListHooks> = (actor, scope, x, request, route) =>
  list(actor, scope, route, request, 'hooks', x)
export const listReleasesResult: Result<ListReleases> = (actor, scope, x, request, route) =>
  list(actor, scope, route, request, 'releases', x)
export const listDeploymentsResult: Result<ListDeployments> = (actor, scope, x, request, route) =>
  list(
    actor,
    scope,
    route,
    request,
    'deployments',
    x,
    (r) =>
      r.kind === 'deployments' &&
      (!x.sha || x.sha === r.commit) &&
      (!x.ref || x.ref === r.ref) &&
      (!x.task || x.task === r.task) &&
      (!x.environment || x.environment === r.environment),
  )
export const listCommitCommentsResult: Result<ListCommitComments> = (
  actor,
  scope,
  x,
  request,
  route,
) =>
  list(
    actor,
    scope,
    route,
    request,
    'comments',
    x,
    (r) => !x.since || Date.parse(r.created_at) > Date.parse(x.since),
    x.direction !== 'desc',
  )
export const listRevisionCommentsResult: Result<
  v.InferOutput<typeof listRevisionCommentsContract.input>
> = async (actor, scope, input, request, route) => {
  const view = await version(actor, scope)
  if (view.status !== 'ok') return view
  const commit = retainedCommit(view, input.commit_sha)
  if (!commit) return missing
  return list(actor, scope, route, request, 'comments', input, (row) => row.commit === commit, true)
}
export const listStatusesResult: Result<ListStatuses> = async (actor, scope, x, request, route) => {
  const view = await version(actor, scope)
  if (view.status !== 'ok') return view
  const sha = retainedCommit(view, x.ref)
  if (!sha) return missing
  const result = await publicationsForActor(actor, scope, 'statuses')
  if (result.status !== 'ok') return result
  const rows = result.records.filter(
    (row): row is StatusRow => row.kind === 'statuses' && row.commit === sha,
  )
  return ok(await projectStatuses(actor, request, route, scope.repositoryId, pageOf(rows, x)))
}
export const listDownloadsResult: Result<ListDownloads> = async (
  actor,
  scope,
  x,
  request,
  route,
) => {
  const result = await publicationsForActor(actor, scope, 'releases')
  if (result.status !== 'ok') return result
  return ok(
    pageOf(result.records, x).flatMap((row) =>
      row.kind === 'releases' && row.commit
        ? [
            {
              id: row.id,
              created_at: row.created_at,
              name: row.tag_name + '.zip',
              download_url: root(route) + '/zipball/' + encodeURIComponent(row.commit),
            },
          ]
        : [],
    ),
  )
}
