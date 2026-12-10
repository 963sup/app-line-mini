/** @publicHttpRoute /api/account/manage-owners */
import { jsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { parseManageOwnersInput } from '../../../../../contexts/account/contracts/operations/ownership/manage-owners.input.ts'
import { manageOwnersForActor } from '../../../../../bootstrap/operations/account/ownership/manage-owners.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
export function POST({ request }: { request: Request }) {
  return jsonEndpoint(
    request,
    parseManageOwnersInput,
    (data) => withPrincipal(request, data, manageOwnersForActor),
    {
      'last-owner': 409,
    },
  )
}
