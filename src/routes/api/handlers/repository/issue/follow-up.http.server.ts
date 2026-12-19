/** @publicHttpRoute /api/automation/follow-ups */
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
import { performFollowUp } from '../../../../../bootstrap/operations/repository/index.server.ts'
import { followUpContract } from '../../../../../contexts/collaboration/repository/contracts/operations/issue/follow-up.contract.ts'
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, followUpContract, (input) =>
    withPrincipal(request, input, performFollowUp),
  )
}
