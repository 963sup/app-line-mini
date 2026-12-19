/** @publicHttpRoute /api/account/manage-teams */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { manageTeamsContract } from '../../../../../contexts/governance/organization/contracts/operations/team/manage-teams.contract.ts'
import { manageTeamsForActor } from '../../../../../bootstrap/operations/account/index.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, manageTeamsContract, (data) =>
    withPrincipal(request, data, manageTeamsForActor),
  )
}
