/** @publicHttpRoute /api/iam/change-team-membership */
import { jsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { parseChangeTeamMembershipInput } from '../../../../../contexts/iam/contracts/operations/membership/change-team-membership.input.ts'
import { changeTeamMembershipForActor } from '../../../../../bootstrap/operations/iam/membership/change-team-membership.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
export function POST({ request }: { request: Request }) {
  return jsonEndpoint(request, parseChangeTeamMembershipInput, (data) =>
    withPrincipal(request, data, changeTeamMembershipForActor),
  )
}
