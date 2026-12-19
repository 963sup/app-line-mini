/** @publicHttpRoute /api/iam/change-team-membership */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { changeTeamMembershipContract } from '../../../../../contexts/governance/organization/contracts/operations/membership/change-team-membership.contract.ts'
import { changeTeamMembershipForActor } from '../../../../../bootstrap/operations/iam/index.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, changeTeamMembershipContract, (data) =>
    withPrincipal(request, data, changeTeamMembershipForActor),
  )
}
