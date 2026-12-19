/** @publicHttpRoute /api/account/list-my-accounts */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { listMyAccountsContract } from '../../../../../contexts/governance/organization/contracts/operations/directory/list-my-accounts.contract.ts'
import { listMyAccountsForActor } from '../../../../../bootstrap/operations/account/index.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, listMyAccountsContract, (data) =>
    withPrincipal(request, data, listMyAccountsForActor),
  )
}
