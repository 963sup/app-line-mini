/** @publicHttpRoute /api/account/list-my-accounts */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { contract } from '../../../../../contexts/account/contracts/operations/directory/list-my-accounts.contract.ts'
import { listMyAccountsForActor } from '../../../../../bootstrap/operations/account/directory/list-my-accounts.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, contract, (data) =>
    withPrincipal(request, data, listMyAccountsForActor),
  )
}
