/** @publicHttpRoute /api/account/manage-owners */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { manageOwnersContract } from '../../../../../contexts/governance/organization/contracts/operations/ownership/manage-owners.contract.ts'
import { manageOwnersForActor } from '../../../../../bootstrap/operations/account/index.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(
    request,
    manageOwnersContract,
    (data) => withPrincipal(request, data, manageOwnersForActor),
    { 'last-owner': 409 },
  )
}
