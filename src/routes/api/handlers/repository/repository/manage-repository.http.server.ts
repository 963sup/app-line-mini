/** @publicHttpRoute /api/repository/manage */
import { manageRepositoryContract } from '../../../../../contexts/collaboration/contracts/repository-manage-repository.contract.ts'
import { withPrincipal } from '../../../../../bootstrap/bootstrap-public.server.ts'
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { manageRepositoryForActor } from '../../../../../bootstrap/operations/repository/repository-public.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, manageRepositoryContract, (data) =>
    withPrincipal(request, data, manageRepositoryForActor),
  )
}
