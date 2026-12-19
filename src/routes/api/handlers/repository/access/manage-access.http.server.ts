/** @publicHttpRoute /api/repository/manage-access */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { manageAccessContract } from '../../../../../contexts/collaboration/repository/contracts/operations/access/manage-access.contract.ts'
import { manageAccessForActor } from '../../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, manageAccessContract, (data) =>
    withPrincipal(request, data, manageAccessForActor),
  )
}
