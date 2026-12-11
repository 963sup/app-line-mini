/** @publicHttpRoute /api/account/read-account */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { contract } from '../../../../../contexts/account/contracts/operations/directory/read-account.contract.ts'
import { readAccountForActor } from '../../../../../bootstrap/operations/account/directory/read-account.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, contract, (data) =>
    withPrincipal(request, data, readAccountForActor),
  )
}
