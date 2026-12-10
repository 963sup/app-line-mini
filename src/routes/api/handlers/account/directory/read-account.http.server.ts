/** @publicHttpRoute /api/account/read-account */
import { jsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { parseReadAccountInput } from '../../../../../contexts/account/contracts/operations/directory/read-account.input.ts'
import { readAccountForActor } from '../../../../../bootstrap/operations/account/directory/read-account.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
export function POST({ request }: { request: Request }) {
  return jsonEndpoint(request, parseReadAccountInput, (data) =>
    withPrincipal(request, data, readAccountForActor),
  )
}
