/** @publicHttpRoute /api/project/manage */
import { withPrincipal } from '../../../../../bootstrap/bootstrap-public.server.ts'
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { manageProjectContract } from '../../../../../contexts/collaboration/contracts/project-manage-project.contract.ts'
import { performProjectChange } from '../../../../../bootstrap/operations/project/project-public.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, manageProjectContract, (input) =>
    withPrincipal(request, input, performProjectChange),
  )
}
