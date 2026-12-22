/** @publicHttpRoute /api/account/deletion */
import { deleteProfileContract } from '../../../../../contracts/iam-profile-delete-profile.contract.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { deleteProfileForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'

export function deleteProfile({ request }: { request: Request }) {
  return contractJsonEndpoint(request, deleteProfileContract, (input) =>
    httpResult(withPrincipal(request, input, deleteProfileForActor)),
  )
}
