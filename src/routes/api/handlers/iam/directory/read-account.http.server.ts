/** @publicHttpRoute /api/account/read-account */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { readAccountContract } from '../../../../../contexts/governance/contracts/organization-directory-read-account.contract.ts'
import { readAccountForActor } from '../../../../../bootstrap/operations/account/index.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, readAccountContract, (data) =>
    withPrincipal(request, data, readAccountForActor),
  )
}
