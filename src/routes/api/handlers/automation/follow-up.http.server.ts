/** @publicHttpRoute /api/automation/follow-ups */
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import { performFollowUp } from '../../../../bootstrap/operations/automation/follow-up.server.ts'
import { contract } from '../../../../contexts/automation/contracts/operations/follow-up/follow-up.contract.ts'
import { contractJsonEndpoint } from '../../../../infrastructure/http/response/json-endpoint.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, contract, (input) =>
    withPrincipal(request, input, performFollowUp),
  )
}
