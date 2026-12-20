/** @publicHttpRoute /api/iam/change-owner-eligibility */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { changeOwnerEligibilityContract } from '../../../../../contexts/governance/contracts/organization-membership-change-owner-eligibility.contract.ts'
import { changeOwnerEligibilityForActor } from '../../../../../bootstrap/operations/iam/iam-public.server.ts'
import { withPrincipal } from '../../../../../bootstrap/bootstrap-public.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(
    request,
    changeOwnerEligibilityContract,
    (data) => withPrincipal(request, data, changeOwnerEligibilityForActor),
    { 'last-owner': 409 },
  )
}
