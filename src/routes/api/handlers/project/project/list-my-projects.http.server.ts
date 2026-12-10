/** @publicHttpRoute /api/project/list-my-projects */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { contract } from '../../../../../contexts/project/contracts/operations/project/list-my-projects.contract.ts'
import { listMyProjectsForActor } from '../../../../../bootstrap/operations/project/project/list-my-projects.server.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, contract, (data) =>
    withPrincipal(request, data, listMyProjectsForActor),
  )
}
