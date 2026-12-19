import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { listIssuesForActor } from '../../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
import { listIssuesContract } from '../../../../../contexts/collaboration/repository/contracts/operations/issue/list-issues.contract.ts'
import { readIssueContract } from '../../../../../contexts/collaboration/repository/contracts/operations/issue/read-issue.contract.ts'
import type { IssueResource } from '../../../../../contexts/collaboration/repository/contracts/operations/issue/issue-resource.ts'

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
