/** @publicHttpRoute /api/user/profile */
import { userProfileContract } from '../../../../../contexts/governance/contracts/iam-profile-user-profile.contract.ts'
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { withPrincipal } from '../../../../../bootstrap/bootstrap-public.server.ts'
import { changeUserProfile } from '../../../../../bootstrap/operations/account/account-public.server.ts'

export function manageUserProfile({ request }: { request: Request }) {
  return contractJsonEndpoint(request, userProfileContract, (input) =>
    withPrincipal(request, input, changeUserProfile),
  )
}
