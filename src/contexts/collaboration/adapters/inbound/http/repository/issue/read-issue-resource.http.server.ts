import { listIssueCommentsContract } from '../../../../../contracts/repository-issue-list-issue-comments.contract.ts'
import { resolveRepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import type { RepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { listIssuesForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { listIssuesContract } from '../../../../../contracts/repository-issue-list-issues.contract.ts'
import { readIssueContract } from '../../../../../contracts/repository-issue-read-issue.contract.ts'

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
  return contractJsonEndpoint(
    request,
    listIssuesContract,
    (data) => httpResult(withPrincipal(request, data, listIssuesForActor)),
    {},
    (body) => ({ resource: params, body }),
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
  return contractJsonEndpoint(
    request,
    readIssueContract,
    (data) => httpResult(withPrincipal(request, data, listIssuesForActor)),
    {},
    (body) => ({ resource: params, body }),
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
      const result = await httpResult(withPrincipal(request, input.issue, listIssuesForActor))
      if (result.status !== 'ok') return result
      const issue = result.issues.find((row) => row.number === input.issue.detailNumber)
      if (!issue) return { status: 'not-found' as const, message: 'Not Found' }
      const start = (input.page - 1) * input.per_page
      const path =
        '/' +
        encodeURIComponent(route.owner) +
        '/' +
        encodeURIComponent(route.repo) +
        '/issues/' +
        issue.number
      const since = input.since ? Date.parse(input.since) : undefined
      return (issue.comments ?? [])
        .filter(
          (row) =>
            !row.deleted &&
            !row.moderated &&
            (since === undefined || (row.updatedAt ?? row.createdAt ?? 0) > since),
        )
        .slice(start, start + input.per_page)
        .map((row) => {
          const updated = row.updatedAt ?? row.createdAt
          return {
            id: row.id,
            body: row.body,
            issue_url: new URL('/api/repos' + path, request.url).href,
            html_url: new URL(path + '#issuecomment-' + encodeURIComponent(row.id), request.url)
              .href,
            created_at: row.createdAt === undefined ? null : new Date(row.createdAt).toISOString(),
            updated_at: updated === undefined ? null : new Date(updated).toISOString(),
          }
        })
    },
    {},
    (query) => ({ ...Object(query), issue: { resource, body: query } }),
  )
}
