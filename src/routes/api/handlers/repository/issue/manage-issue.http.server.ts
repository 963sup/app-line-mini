import { issueOperation } from '../../../../../bootstrap/operations/issue/index.server.ts'
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
import { contract as createContract } from '../../../../../contexts/repository/contracts/operations/issue/create-issue.contract.ts'
import { contract as commentContract } from '../../../../../contexts/repository/contracts/operations/issue/comment-issue.contract.ts'
import { contract as updateContract } from '../../../../../contexts/repository/contracts/operations/issue/update-issue.contract.ts'

type IssueRequest = {
  request: Request & { waitUntil?: (work: Promise<unknown>) => void }
  params: { ownerId: string; repositoryId: string; issueNumber?: string }
}

export function createIssue({ request, params }: IssueRequest) {
  return contractJsonEndpoint(
    request,
    createContract,
    (data) => withPrincipal(request, data, issueOperation(request)),
    {},
    (body) => ({ resource: params, body }),
  )
}

export function commentOnIssue({ request, params }: IssueRequest) {
  return contractJsonEndpoint(
    request,
    commentContract,
    (data) => withPrincipal(request, data, issueOperation(request)),
    {},
    (body) => ({ resource: params, body }),
  )
}

export function updateIssue({ request, params }: IssueRequest) {
  return contractJsonEndpoint(
    request,
    updateContract,
    (data) => withPrincipal(request, data, issueOperation(request)),
    {},
    (body) => ({ resource: params, body }),
  )
}
