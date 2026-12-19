/** @publicHttpRoute /api/project/create-project */
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { createProjectContract } from '../../../../../contexts/collaboration/project/contracts/operations/project/create-project.contract.ts'
import { createProjectForActor } from '../../../../../bootstrap/operations/project/index.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, createProjectContract, (input) =>
    withPrincipal(request, input, createProjectForActor),
  )
}
