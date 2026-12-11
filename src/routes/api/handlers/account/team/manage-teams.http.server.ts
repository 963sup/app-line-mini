/** @publicHttpRoute /api/account/manage-teams */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { contract } from '../../../../../contexts/account/contracts/operations/team/manage-teams.contract.ts'
import { manageTeamsForActor } from '../../../../../bootstrap/operations/account/team/manage-teams.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, contract, (data) =>
    withPrincipal(request, data, manageTeamsForActor),
  )
}
