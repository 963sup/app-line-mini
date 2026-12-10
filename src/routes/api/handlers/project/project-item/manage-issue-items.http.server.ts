/** @publicHttpRoute /api/project/manage-issue-items */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { contract } from '../../../../../contexts/project/contracts/operations/project-item/manage-issue-items.contract.ts'
import { manageIssueItemsForActor } from '../../../../../bootstrap/operations/project/project-item/manage-issue-items.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, contract, (data) =>
    withPrincipal(request, data, manageIssueItemsForActor),
  )
}
