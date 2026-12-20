import { issueOperation } from '../../../../../bootstrap/operations/issue/issue-public.server.ts'
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { withPrincipal } from '../../../../../bootstrap/bootstrap-public.server.ts'
import { createIssueContract } from '../../../../../contexts/collaboration/contracts/repository-issue-create-issue.contract.ts'
import { commentIssueContract } from '../../../../../contexts/collaboration/contracts/repository-issue-comment-issue.contract.ts'
import { updateIssueContract } from '../../../../../contexts/collaboration/contracts/repository-issue-update-issue.contract.ts'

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
