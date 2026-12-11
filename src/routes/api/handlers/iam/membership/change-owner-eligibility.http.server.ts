/** @publicHttpRoute /api/iam/change-owner-eligibility */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { contract } from '../../../../../contexts/iam/contracts/operations/membership/change-owner-eligibility.contract.ts'
import { changeOwnerEligibilityForActor } from '../../../../../bootstrap/operations/iam/membership/change-owner-eligibility.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(
    request,
    contract,
    (data) => withPrincipal(request, data, changeOwnerEligibilityForActor),
    { 'last-owner': 409 },
  )
}
