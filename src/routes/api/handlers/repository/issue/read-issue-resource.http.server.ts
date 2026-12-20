import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { listIssuesForActor } from '../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../bootstrap/bootstrap-public.server.ts'
import { listIssuesContract } from '../../../../../contexts/collaboration/contracts/repository-issue-list-issues.contract.ts'
import { readIssueContract } from '../../../../../contexts/collaboration/contracts/repository-issue-read-issue.contract.ts'
import type { IssueResource } from '../../../../../contexts/collaboration/contracts/repository-issue-resource.schema.ts'

export function listIssues({ request, params }: { request: Request; params: IssueResource }) {
  return contractJsonEndpoint(
    request,
    listIssuesContract,
    (data) => withPrincipal(request, data, listIssuesForActor),
    {},
    (body) => ({ resource: params, body }),
  )
}

export function readIssue({ request, params }: { request: Request; params: IssueResource }) {
  return contractJsonEndpoint(
    request,
    readIssueContract,
    (data) => withPrincipal(request, data, listIssuesForActor),
    {},
    (body) => ({ resource: params, body }),
  )
}
