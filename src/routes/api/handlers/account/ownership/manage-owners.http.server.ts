/** @publicHttpRoute /api/account/manage-owners */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { contract } from '../../../../../contexts/account/contracts/operations/ownership/manage-owners.contract.ts'
import { manageOwnersForActor } from '../../../../../bootstrap/operations/account/ownership/manage-owners.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(
    request,
    contract,
    (data) => withPrincipal(request, data, manageOwnersForActor),
    { 'last-owner': 409 },
  )
}
