/** @publicHttpRoute /api/iam/change-team-membership */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { changeTeamMembershipContract } from '../../../../../contexts/governance/contracts/organization-membership-change-team-membership.contract.ts'
import { changeTeamMembershipForActor } from '../../../../../bootstrap/operations/iam/iam-public.server.ts'
import { withPrincipal } from '../../../../../bootstrap/bootstrap-public.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, changeTeamMembershipContract, (data) =>
    withPrincipal(request, data, changeTeamMembershipForActor),
  )
}
