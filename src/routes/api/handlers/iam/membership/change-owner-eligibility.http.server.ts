/** @publicHttpRoute /api/iam/change-owner-eligibility */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { changeOwnerEligibilityContract } from '../../../../../contexts/governance/organization/contracts/operations/membership/change-owner-eligibility.contract.ts'
import { changeOwnerEligibilityForActor } from '../../../../../bootstrap/operations/iam/index.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(
    request,
    changeOwnerEligibilityContract,
    (data) => withPrincipal(request, data, changeOwnerEligibilityForActor),
    { 'last-owner': 409 },
  )
}
