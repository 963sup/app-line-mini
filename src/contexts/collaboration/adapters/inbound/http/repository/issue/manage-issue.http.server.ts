import { resolveRepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import type { RepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import { issueOperation } from '../../../../../../../bootstrap/operations/issue/issue-public.server.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { createIssueContract } from '../../../../../contracts/repository-issue-create-issue.contract.ts'
import { commentIssueContract } from '../../../../../contracts/repository-issue-comment-issue.contract.ts'
import { updateIssueContract } from '../../../../../contracts/repository-issue-update-issue.contract.ts'

type IssueRequest = {
  request: Request & { waitUntil?: (work: Promise<unknown>) => void }
  params: RepositoryRoute & { issue_number?: string }
}

export async function createIssue({ request, params: route }: IssueRequest) {
  const params = await resolveRepositoryRoute(request, {
    owner: route.owner,
    repo: route.repo,
    issueNumber: route.issue_number,
  })
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    createIssueContract,
    (data) => httpResult(withPrincipal(request, data, issueOperation(request))),
    {},
    (body) => ({ resource: params, body }),
  )
}

export async function commentOnIssue({ request, params: route }: IssueRequest) {
  const params = await resolveRepositoryRoute(request, {
    owner: route.owner,
    repo: route.repo,
    issueNumber: route.issue_number,
  })
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    commentIssueContract,
    (data) => httpResult(withPrincipal(request, data, issueOperation(request))),
    {},
    (body) => ({ resource: params, body }),
  )
}

export async function updateIssue({ request, params: route }: IssueRequest) {
  const params = await resolveRepositoryRoute(request, {
    owner: route.owner,
    repo: route.repo,
    issueNumber: route.issue_number,
  })
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    updateIssueContract,
    (data) => httpResult(withPrincipal(request, data, issueOperation(request))),
    {},
    (body) => ({ resource: params, body }),
  )
}
