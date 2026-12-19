/** @publicHttpRoute /api/project/manage */
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { manageProjectContract } from '../../../../../contexts/collaboration/project/contracts/operations/project/manage-project.contract.ts'
import { performProjectChange } from '../../../../../bootstrap/operations/project/index.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, manageProjectContract, (input) =>
    withPrincipal(request, input, performProjectChange),
  )
}
