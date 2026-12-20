/** @publicHttpRoute /api/project/list-my-projects */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { listMyProjectsContract } from '../../../../../contexts/collaboration/contracts/project-list-my-projects.contract.ts'
import { listMyProjectsForActor } from '../../../../../bootstrap/operations/project/project-public.server.ts'
import { withPrincipal } from '../../../../../bootstrap/bootstrap-public.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, listMyProjectsContract, (data) =>
    withPrincipal(request, data, listMyProjectsForActor),
  )
}
