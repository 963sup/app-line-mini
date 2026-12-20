/** @publicHttpRoute /api/repository/manage-access */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { manageAccessContract } from '../../../../../contexts/collaboration/contracts/repository-access-manage-access.contract.ts'
import { manageAccessForActor } from '../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../bootstrap/bootstrap-public.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, manageAccessContract, (data) =>
    withPrincipal(request, data, manageAccessForActor),
  )
}
