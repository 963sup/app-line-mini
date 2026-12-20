/** @publicHttpRoute /api/account/manage-owners */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { manageOwnersContract } from '../../../../../contexts/governance/contracts/organization-ownership-manage-owners.contract.ts'
import { manageOwnersForActor } from '../../../../../bootstrap/operations/account/account-public.server.ts'
import { withPrincipal } from '../../../../../bootstrap/bootstrap-public.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(
    request,
    manageOwnersContract,
    (data) => withPrincipal(request, data, manageOwnersForActor),
    { 'last-owner': 409 },
  )
}
