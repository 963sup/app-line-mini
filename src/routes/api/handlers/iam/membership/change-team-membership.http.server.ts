/** @publicHttpRoute /api/iam/change-team-membership */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { contract } from '../../../../../contexts/iam/contracts/operations/membership/change-team-membership.contract.ts'
import { changeTeamMembershipForActor } from '../../../../../bootstrap/operations/iam/membership/change-team-membership.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, contract, (data) =>
    withPrincipal(request, data, changeTeamMembershipForActor),
  )
}
