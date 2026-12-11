/** @publicHttpRoute /api/user/profile */
import { contract } from '../../../../../contexts/account/contracts/operations/profile/user-profile.contract.ts'
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
import { changeUserProfile } from '../../../../../bootstrap/operations/account/profile/user-profile.server.ts'

export function manageUserProfile({ request }: { request: Request }) {
  return contractJsonEndpoint(request, contract, (input) =>
    withPrincipal(request, input, changeUserProfile),
  )
}
