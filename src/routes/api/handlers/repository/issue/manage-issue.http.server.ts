import { issueOperation } from '../../../../../bootstrap/operations/issue/manage-issue.server.ts'
import { jsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { withPrincipal, type Principal } from '../../../../../bootstrap/index.server.ts'
import { parseManageIssueInput } from '../../../../../contexts/repository/contracts/operations/issue/manage-issue.input.ts'

export function handleManageIssueRequest<R extends { status: string }>(
  request: Request,
  perform: (actor: Principal, input: ReturnType<typeof parseManageIssueInput>) => R | Promise<R>,
  resource: { ownerId: string; repositoryId: string; issueNumber?: string; comments?: boolean },
) {
  return jsonEndpoint(
    request,
    (body) => parseManageIssueInput(body, resource),
    (input) => withPrincipal(request, input, perform),
    {},
    request.method === 'POST' ? 201 : 200,
  )
}

export function manageIssue(
  request: Request & { waitUntil?: (work: Promise<unknown>) => void },
  resource: { ownerId: string; repositoryId: string; issueNumber?: string; comments?: boolean },
) {
  return handleManageIssueRequest(request, issueOperation(request), resource)
}
