/** @publicHttpRoute /api/project/manage-issue-items */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { manageIssueItemsContract } from '../../../../../contexts/collaboration/contracts/project-item-manage-issue-items.contract.ts'
import { manageIssueItemsForActor } from '../../../../../bootstrap/operations/project/project-public.server.ts'
import { withPrincipal } from '../../../../../bootstrap/bootstrap-public.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, manageIssueItemsContract, (data) =>
    withPrincipal(request, data, manageIssueItemsForActor),
  )
}
