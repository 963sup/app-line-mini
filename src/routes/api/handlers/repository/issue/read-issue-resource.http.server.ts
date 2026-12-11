import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { listIssuesForActor } from '../../../../../bootstrap/operations/repository/issue/list-issues.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
import { contract as listContract } from '../../../../../contexts/repository/contracts/operations/issue/list-issues.contract.ts'
import { contract as readContract } from '../../../../../contexts/repository/contracts/operations/issue/read-issue.contract.ts'
import type { IssueResource } from '../../../../../contexts/repository/contracts/operations/issue/issue-resource.ts'

export function listIssues({ request, params }: { request: Request; params: IssueResource }) {
  return contractJsonEndpoint(
    request,
    listContract,
    (data) => withPrincipal(request, data, listIssuesForActor),
    {},
    (body) => ({ resource: params, body }),
  )
}

export function readIssue({ request, params }: { request: Request; params: IssueResource }) {
  return contractJsonEndpoint(
    request,
    readContract,
    (data) => withPrincipal(request, data, listIssuesForActor),
    {},
    (body) => ({ resource: params, body }),
  )
}
