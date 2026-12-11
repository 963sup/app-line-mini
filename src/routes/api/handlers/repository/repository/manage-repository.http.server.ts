/** @publicHttpRoute /api/repository/manage */
import { contract } from '../../../../../contexts/repository/contracts/operations/repository/manage-repository.contract.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { manageRepositoryForActor } from '../../../../../bootstrap/operations/repository/repository/manage-repository.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, contract, (data) =>
    withPrincipal(request, data, manageRepositoryForActor),
  )
}
