/** @publicHttpRoute /api/account/manage-teams */
import { jsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { parseManageTeamsInput } from '../../../../../contexts/account/contracts/operations/team/manage-teams.input.ts'
import { manageTeamsForActor } from '../../../../../bootstrap/operations/account/team/manage-teams.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
export function POST({ request }: { request: Request }) {
  return jsonEndpoint(request, parseManageTeamsInput, (data) =>
    withPrincipal(request, data, manageTeamsForActor),
  )
}
