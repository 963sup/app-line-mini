import {
  publicUsernamesForActor,
  resolveUsernameForActor,
} from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { commentProjection, issueActors, issueResource } from './issue-resource.http.server.ts'

import { listIssueCommentsContract } from '../../../../../contracts/repository-issue-list-issue-comments.contract.ts'
import { resolveRepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import type { RepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { listIssuesForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import {
  listIssuesContract,
  matchesIssueFields,
} from '../../../../../contracts/repository-issue-list-issues.contract.ts'
import { readIssueContract } from '../../../../../contracts/repository-issue-read-issue.contract.ts'

function queryFields(request: Request) {
  const params = new URL(request.url).searchParams
  if (params.size !== new Set(params.keys()).size || params.has('scope') || params.has('issue'))
    throw Error('Invalid query')
  const { expectedSubject, ...fields } = Object.fromEntries(params)
  return { actor: params.has('expectedSubject') ? { expectedSubject } : {}, fields }
}
export async function listIssues({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { issue_number?: string }
}) {
  const params = await resolveRepositoryRoute(request, {
    owner: route.owner,
    repo: route.repo,
    issueNumber: route.issue_number,
  })
  if (params instanceof Response) return params
  const headers = new Headers()
  return contractJsonEndpoint(
    request,
    listIssuesContract,
    async (data) => {
      const result = await httpResult(
        withPrincipal(request, data.scope, async (actor, scope) => {
          const selection = await listIssuesForActor(actor, {
            ...scope,
            classification:
              data.labels || data.milestone || data.sort === 'comments'
                ? {
                    labels: data.labels,
                    milestone: data.milestone,
                    ...(data.sort === 'comments' && { counts: true }),
                  }
                : undefined,
          })
          if (selection.status !== 'ok') return selection
          const identify = async (name?: string) => {
            if (!name) return
            const resolved = await resolveUsernameForActor(actor, {
              subject: actor.subject,
              username: name,
            })
            return resolved.status === 'current' && resolved.target.kind === 'User'
              ? resolved.target.id
              : null
          }
          const [creator, mentioned, assignee] = await Promise.all([
            identify(data.creator),
            identify(data.mentioned),
            identify(data.assignee === 'none' || data.assignee === '*' ? undefined : data.assignee),
          ])
          const issues = selection.issues.filter(
            (row) =>
              matchesIssueFields(row, data) &&
              (creator === undefined || creator === row.createdBy) &&
              (mentioned === undefined ||
                (mentioned !== null && row.mentionedUserIds?.includes(mentioned))) &&
              (data.assignee === 'none'
                ? row.assigneeId === null
                : data.assignee === '*'
                  ? row.assigneeId !== null
                  : assignee === undefined || (assignee !== null && row.assigneeId === assignee)),
          )
          return { ...selection, issues }
        }),
      )
      if (result.status !== 'ok') return result
      headers.set('x-can-manage-issues', String(result.canManage))
      const start = (data.page - 1) * data.per_page
      const since = data.since ? Date.parse(data.since) : undefined
      const sign = data.direction === 'asc' ? 1 : -1
      const timestamp = (row: (typeof result.issues)[number]) =>
        data.sort === 'comments'
          ? (row.commentCount ?? 0)
          : ((data.sort === 'updated' ? row.updatedAt : undefined) ?? row.createdAt ?? 0)
      const page = result.issues
        .filter(
          (row) =>
            (data.state === 'all' || (row.closeReason === null) === (data.state === 'open')) &&
            (since === undefined || (row.updatedAt ?? row.createdAt ?? 0) > since),
        )
        .sort((a, b) => sign * (timestamp(a) - timestamp(b) || a.number - b.number))
        .slice(start, start + data.per_page)
      const names = await issueActors(request, page)
      return page.map((row) => issueResource(request, route, row, names))
    },
    {},
    () => {
      const { actor, fields } = queryFields(request)
      return { ...fields, scope: { resource: params, body: actor } }
    },
    undefined,
    headers,
  )
}

export async function readIssue({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { issue_number?: string }
}) {
  const params = await resolveRepositoryRoute(request, {
    owner: route.owner,
    repo: route.repo,
    issueNumber: route.issue_number,
  })
  if (params instanceof Response) return params
  const headers = new Headers()
  return contractJsonEndpoint(
    request,
    readIssueContract,
    async (data) => {
      const result = await httpResult(withPrincipal(request, data, listIssuesForActor))
      if (result.status !== 'ok') return result
      const row = result.issues.find((item) => item.number === data.detailNumber)
      if (!row) return { status: 'not-found' as const, message: 'Not Found' }
      headers.set('x-can-manage-issues', String(result.canManage))
      return {
        status: 'ok' as const,
        ...issueResource(request, route, row, await issueActors(request, [row])),
      }
    },
    {},
    (body) => {
      queryFields(request)
      return { resource: params, body }
    },
    undefined,
    headers,
  )
}

export async function listIssueComments({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { issue_number: string }
}) {
  const resource = await resolveRepositoryRoute(request, {
    owner: route.owner,
    repo: route.repo,
    issueNumber: route.issue_number,
  })
  if (resource instanceof Response) return resource
  return contractJsonEndpoint(
    request,
    listIssueCommentsContract,
    async (input) => {
      const response = await httpResult(
        withPrincipal(request, input.issue, async (actor, query) => {
          const result = await listIssuesForActor(actor, query)
          if (result.status !== 'ok') return result
          const issue = result.issues.find((row) => row.number === input.issue.detailNumber)
          if (!issue) return { status: 'not-found' as const }
          const start = (input.page - 1) * input.per_page
          const since = input.since ? Date.parse(input.since) : undefined
          const page = (issue.comments ?? [])
            .filter(
              (row) =>
                !row.deleted &&
                !row.moderated &&
                (since === undefined || (row.updatedAt ?? row.createdAt ?? 0) > since),
            )
            .slice(start, start + input.per_page)

          const names = await publicUsernamesForActor(
            actor,
            page.map((row) => row.authorId),
          )
          return {
            status: 'ok' as const,
            rows: page.map((row) =>
              commentProjection(request, route, issue.number, row, names.get(row.authorId)),
            ),
          }
        }),
      )
      return response.status === 'ok' ? response.rows : response
    },
    {},
    () => {
      const { fields, actor } = queryFields(request)
      return { ...fields, issue: { resource, body: actor } }
    },
  )
}
