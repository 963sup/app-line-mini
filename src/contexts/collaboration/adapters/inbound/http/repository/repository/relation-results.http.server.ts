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
  publicUsernamesForActor,
  readPublicProfileForActor,
} from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import {
  publicUserIdentity,
  repositoryPaths,
} from '../../../../../contracts/repository-projection.schema.ts'
import {
  publicationIdentity,
  retainedCommit,
} from '../../../../../contracts/repository-relation.schema.ts'
import { isInputRecord } from '../../../../../../../core/operation/operation-record.core.ts'
import type { RepositoryRoute } from './resolve-repository.http.server.ts'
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
  if (value.archive instanceof Uint8Array)
    return new Response(new Uint8Array(value.archive), {
      headers: {
        ...headers,
        'content-type': 'application/zip',
        'content-disposition': 'attachment; filename="snapshot.zip"',
      },
    })
  return Response.json(value.languages, { headers })
}
function version(actor: Actor, scope: Scope) {
  return readVersionControlForActor(actor, { ...scope, subject: actor.subject })
}
export const readArchiveResult: Result<ReadArchive> = async (actor, scope, input) => {
  const view = await version(actor, scope)
  if (view.status !== 'ok') return view
  const sha = retainedCommit(view, input.ref)
  const commit = view.commits.find((c) => c.id === sha)
  if (!commit) return missing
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
  return ok({ status: 'ok', archive: zipSync(files, { level: 1 }) })
}
export const readLanguagesResult: Result<ReadLanguages> = async (actor, scope) => {
  const view = await version(actor, scope)
  if (view.status !== 'ok') return view
  const sha = view.branches.find((b) => b.name === view.defaultBranch)?.headCommitId
  const languages: Record<string, number> = {}
  for (const entry of view.commits.find((c) => c.id === sha)?.snapshot ?? []) {
    if (entry.kind !== 'data') continue
    const ext = entry.resourceId.split('.').at(-1)?.toLowerCase()
    const types: Record<string, string> = {
      ts: 'TypeScript',
      tsx: 'TypeScript',
      js: 'JavaScript',
      py: 'Python',
      go: 'Go',
      json: 'JSON',
      md: 'Markdown',
      css: 'CSS',
      html: 'HTML',
      sql: 'SQL',
      java: 'Java',
      rs: 'Rust',
    }
    const key =
      ext && entry.resourceId.includes('.') && Object.hasOwn(types, ext)
        ? types[ext]
        : entry.format && entry.format !== 'text'
          ? 'JSON'
          : 'Text'
    languages[key] = (languages[key] ?? 0) + new TextEncoder().encode(entry.content).length
  }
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
export const listTeamsResult: Result<ListTeams> = async (actor, scope, input) => {
  const result = await directory(actor, scope)
  if (result.status !== 'ok') return { status: result.status }
  if (!('effectiveAccess' in result) || !result.effectiveAccess) return missing
  return ok(
    pageOf(
      result.teams.map((t) => ({
        id: t.id,
        name: t.name,
        node_id: 'Team:' + t.id,
        permission: t.role,
      })),
      input,
    ),
  )
}
export const listEventsResult: Result<ListEvents> = async (actor, scope, input) => {
  const view = await version(actor, scope)
  if (view.status !== 'ok') return view
  const issues = await listIssuesForActor(actor, scope)
  if (issues.status !== 'ok') return issues
  const rows = [
    ...view.commits.map((c) => ({
      id: 'commit:' + c.id,
      sha: c.id,
      type: 'PushEvent',
      created_at: iso(c.committedAt),
    })),
    ...view.pulls.map((p) => ({
      id: 'pull:' + p.request.id,
      type: 'PullRequestEvent',
      issue_number: p.request.number,
      created_at: iso(p.request.createdAt),
    })),
    ...issues.issues.flatMap((i) =>
      i.createdAt === undefined
        ? []
        : [
            {
              id: 'issue:' + i.id,
              type: 'IssuesEvent',
              issue_number: i.number,
              created_at: iso(i.createdAt),
            },
          ],
    ),
  ]
  return ok(
    pageOf(
      rows.sort((a, b) => b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id)),
      input,
    ),
  )
}
export const listIssueEventsResult: Result<ListIssueEvents> = async (actor, scope, input) => {
  const rows = await publicationsForActor(actor, scope, 'issue-events')
  if (rows.status !== 'ok') return rows
  return ok(pageOf(rows.events, input))
}
export const listNotificationsResult: Result<ListNotifications> = async (actor, scope, input) => {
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
      notices.push({
        id: n.threadId,
        reason: n.reason ?? 'subscribed',
        unread: !n.read,
        updated_at: iso(n.occurredAt),
        subject: {
          title: n.title,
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
  if (subscribed === undefined && result.since === undefined) return missing
  const repositoryUrl = new URL(root(route), request.url).href
  return ok({
    status: 'ok',
    subscribed: result.watching,
    ignored: false,
    reason: null,
    ...(result.since !== undefined && { created_at: iso(result.since) }),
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
export const mergeBranchesResult: Result<MergeBranches> = async (actor, scope, input) => {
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
  return result.status === 'ok' ? ok({ status: 'ok', sha: result.commitId }) : result
}
function project(row: Row, route: RepositoryRoute, repositoryId: string) {
  const { node_id, updated_at, ...base } = publicationIdentity(repositoryId, row)
  switch (row.kind) {
    case 'hooks':
      return {
        ...base,
        updated_at,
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
        ref: row.ref,
        environment: row.environment,
        task: row.task,
        description: row.description,
        sha: row.commit,
      }
    case 'releases':
      return {
        ...base,
        node_id,
        tag_name: row.tag_name,
        target_commitish: row.target_commitish || row.commit,
        name: row.name,
        body: row.body,
        draft: false,
        prerelease: row.prerelease,
        published_at: base.created_at,
        zipball_url: root(route) + '/zipball/' + encodeURIComponent(row.commit ?? ''),
      }
    case 'comments':
      return { ...base, node_id, updated_at, body: row.body, commit_id: row.commit }
  }
}
async function save(
  actor: Actor,
  scope: Scope,
  route: RepositoryRoute,
  requestId: string,
  fields: Publication,
) {
  const value = await publicationsForActor(actor, scope, fields.kind, { requestId, fields })
  return value.status === 'ok'
    ? ok({ status: 'ok', ...project(value.records[0], route, scope.repositoryId) })
    : value
}
export const createCommitCommentResult: Result<CreateCommitComment> = (
  actor,
  scope,
  x,
  _request,
  route,
) =>
  save(actor, scope, route, x.requestId, {
    kind: 'comments',
    commit_id: x.commit_sha,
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
  const row = value.records[0]
  if (row?.kind !== 'statuses') throw Error('Unexpected status publication')
  const [status] = await projectStatuses(actor, request, route, scope.repositoryId, [row])
  return ok({ status: 'ok', ...status })
}
export const createDeploymentResult: Result<CreateDeployment> = (
  actor,
  scope,
  x,
  _request,
  route,
) =>
  save(actor, scope, route, x.requestId, {
    kind: 'deployments',
    ref: x.ref,
    task: x.task,
    environment: x.environment,
    description: x.description,
  })
export const createReleaseResult: Result<CreateRelease> = (actor, scope, x, _request, route) =>
  save(actor, scope, route, x.requestId, {
    kind: 'releases',
    tag_name: x.tag_name,
    target_commitish: x.target_commitish ?? '',
    name: x.name ?? x.tag_name,
    body: x.body,
    prerelease: x.prerelease,
  })
export const createHookResult: Result<CreateHook> = (actor, scope, x, _request, route) =>
  save(actor, scope, route, x.requestId, {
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
  kind: Publication['kind'],
  page: { page: number; per_page: number },
  filter: (row: Row) => boolean = () => true,
  ascending = false,
) {
  const result = await publicationsForActor(actor, scope, kind)
  if (result.status !== 'ok') return result
  const rows = result.records.filter(filter)
  if (ascending) rows.reverse()
  return ok(pageOf(rows, page).map((row) => project(row, route, scope.repositoryId)))
}
export const listHooksResult: Result<ListHooks> = (actor, scope, x, _request, route) =>
  list(actor, scope, route, 'hooks', x)
export const listReleasesResult: Result<ListReleases> = (actor, scope, x, _request, route) =>
  list(actor, scope, route, 'releases', x)
export const listDeploymentsResult: Result<ListDeployments> = (actor, scope, x, _request, route) =>
  list(
    actor,
    scope,
    route,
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
  _request,
  route,
) =>
  list(
    actor,
    scope,
    route,
    'comments',
    x,
    (r) => !x.since || Date.parse(r.created_at) > Date.parse(x.since),
    x.direction !== 'desc',
  )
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
  _request,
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
