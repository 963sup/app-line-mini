/** @publicHttpRoute /api/project/create-project */
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { contract } from '../../../../../contexts/project/contracts/operations/project/create-project.contract.ts'
import { createProjectForActor } from '../../../../../bootstrap/operations/project/project/create-project.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, contract, (input) =>
    withPrincipal(request, input, createProjectForActor),
  )
}
