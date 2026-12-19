import { issueOperation } from '../../../../../bootstrap/operations/issue/index.server.ts'
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
import { createIssueContract } from '../../../../../contexts/collaboration/repository/contracts/operations/issue/create-issue.contract.ts'
import { commentIssueContract } from '../../../../../contexts/collaboration/repository/contracts/operations/issue/comment-issue.contract.ts'
import { updateIssueContract } from '../../../../../contexts/collaboration/repository/contracts/operations/issue/update-issue.contract.ts'

type IssueRequest = {
  request: Request & { waitUntil?: (work: Promise<unknown>) => void }
  params: { ownerId: string; repositoryId: string; issueNumber?: string }
}

export function createIssue({ request, params }: IssueRequest) {
  return contractJsonEndpoint(
    request,
    createIssueContract,
    (data) => withPrincipal(request, data, issueOperation(request)),
    {},
    (body) => ({ resource: params, body }),
  )
}

export function commentOnIssue({ request, params }: IssueRequest) {
  return contractJsonEndpoint(
    request,
    commentIssueContract,
    (data) => withPrincipal(request, data, issueOperation(request)),
    {},
    (body) => ({ resource: params, body }),
  )
}

export function updateIssue({ request, params }: IssueRequest) {
  return contractJsonEndpoint(
    request,
    updateIssueContract,
    (data) => withPrincipal(request, data, issueOperation(request)),
    {},
    (body) => ({ resource: params, body }),
  )
}
