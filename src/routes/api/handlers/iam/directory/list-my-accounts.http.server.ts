/** @publicHttpRoute /api/account/list-my-accounts */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { listMyAccountsContract } from '../../../../../contexts/governance/contracts/organization-directory-list-my-accounts.contract.ts'
import { listMyAccountsForActor } from '../../../../../bootstrap/operations/account/account-public.server.ts'
import { withPrincipal } from '../../../../../bootstrap/bootstrap-public.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, listMyAccountsContract, (data) =>
    withPrincipal(request, data, listMyAccountsForActor),
  )
}
