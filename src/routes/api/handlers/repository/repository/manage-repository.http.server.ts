/** @publicHttpRoute /api/repository/manage */
import { manageRepositoryContract } from '../../../../../contexts/collaboration/repository/contracts/operations/repository/manage-repository.contract.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { manageRepositoryForActor } from '../../../../../bootstrap/operations/repository/index.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, manageRepositoryContract, (data) =>
    withPrincipal(request, data, manageRepositoryForActor),
  )
}
