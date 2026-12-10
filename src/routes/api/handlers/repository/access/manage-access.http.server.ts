/** @publicHttpRoute /api/repository/manage-access */
import { jsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { parseManageAccessInput } from '../../../../../contexts/repository/contracts/operations/access/manage-access.input.ts'
import { manageAccessForActor } from '../../../../../bootstrap/operations/repository/access/manage-access.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
export function POST({ request }: { request: Request }) {
  return jsonEndpoint(request, parseManageAccessInput, (data) =>
    withPrincipal(request, data, manageAccessForActor),
  )
}
