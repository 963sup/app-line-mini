/** @publicHttpRoute /api/repository/manage-access */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { contract } from '../../../../../contexts/repository/contracts/operations/access/manage-access.contract.ts'
import { manageAccessForActor } from '../../../../../bootstrap/operations/repository/access/manage-access.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, contract, (data) =>
    withPrincipal(request, data, manageAccessForActor),
  )
}
