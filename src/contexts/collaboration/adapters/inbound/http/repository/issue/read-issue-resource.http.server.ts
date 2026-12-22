import { resolveRepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import type { RepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import { contractJsonEndpoint } from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { listIssuesForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { listIssuesContract } from '../../../../../contracts/repository-issue-list-issues.contract.ts'
import { readIssueContract } from '../../../../../contracts/repository-issue-read-issue.contract.ts'

export async function listIssues({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { issueNumber?: string }
}) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    listIssuesContract,
    (data) => withPrincipal(request, data, listIssuesForActor),
    {},
    (body) => ({ resource: params, body }),
  )
}

export async function readIssue({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { issueNumber?: string }
}) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    readIssueContract,
    (data) => withPrincipal(request, data, listIssuesForActor),
    {},
    (body) => ({ resource: params, body }),
  )
}
