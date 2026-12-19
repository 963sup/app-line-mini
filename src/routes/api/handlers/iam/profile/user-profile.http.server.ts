/** @publicHttpRoute /api/user/profile */
import { userProfileContract } from '../../../../../contexts/governance/iam/contracts/operations/profile/user-profile.contract.ts'
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
import { changeUserProfile } from '../../../../../bootstrap/operations/account/index.server.ts'

export function manageUserProfile({ request }: { request: Request }) {
  return contractJsonEndpoint(request, userProfileContract, (input) =>
    withPrincipal(request, input, changeUserProfile),
  )
}
