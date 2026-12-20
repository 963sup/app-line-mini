/** @publicHttpRoute /api/project/create-project */
import { withPrincipal } from '../../../../../bootstrap/bootstrap-public.server.ts'
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { createProjectContract } from '../../../../../contexts/collaboration/contracts/project-create-project.contract.ts'
import { createProjectForActor } from '../../../../../bootstrap/operations/project/project-public.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, createProjectContract, (input) =>
    withPrincipal(request, input, createProjectForActor),
  )
}
