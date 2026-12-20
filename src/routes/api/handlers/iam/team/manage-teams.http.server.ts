/** @publicHttpRoute /api/account/manage-teams */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { manageTeamsContract } from '../../../../../contexts/governance/contracts/organization-team-manage-teams.contract.ts'
import { manageTeamsForActor } from '../../../../../bootstrap/operations/account/account-public.server.ts'
import { withPrincipal } from '../../../../../bootstrap/bootstrap-public.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, manageTeamsContract, (data) =>
    withPrincipal(request, data, manageTeamsForActor),
  )
}
