/** @publicHttpRoute /api/iam/change-owner-eligibility */
import { jsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { parseChangeOwnerEligibilityInput } from '../../../../../contexts/iam/contracts/operations/membership/change-owner-eligibility.input.ts'
import { changeOwnerEligibilityForActor } from '../../../../../bootstrap/operations/iam/membership/change-owner-eligibility.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
export function POST({ request }: { request: Request }) {
  return jsonEndpoint(
    request,
    parseChangeOwnerEligibilityInput,
    (data) => withPrincipal(request, data, changeOwnerEligibilityForActor),
    {
      'last-owner': 409,
    },
  )
}
