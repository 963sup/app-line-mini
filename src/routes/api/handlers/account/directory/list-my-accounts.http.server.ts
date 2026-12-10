/** @publicHttpRoute /api/account/list-my-accounts */
import { jsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { parseListMyAccountsInput } from '../../../../../contexts/account/contracts/operations/directory/list-my-accounts.input.ts'
import { listMyAccountsForActor } from '../../../../../bootstrap/operations/account/directory/list-my-accounts.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
export function POST({ request }: { request: Request }) {
  return jsonEndpoint(request, parseListMyAccountsInput, (data) =>
    withPrincipal(request, data, listMyAccountsForActor),
  )
}
