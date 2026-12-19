/** @publicHttpRoute /api/project/manage-issue-items */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { manageIssueItemsContract } from '../../../../../contexts/collaboration/project/contracts/operations/project-item/manage-issue-items.contract.ts'
import { manageIssueItemsForActor } from '../../../../../bootstrap/operations/project/index.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, manageIssueItemsContract, (data) =>
    withPrincipal(request, data, manageIssueItemsForActor),
  )
}
