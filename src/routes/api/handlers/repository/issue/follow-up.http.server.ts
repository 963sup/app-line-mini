/** @publicHttpRoute /api/automation/follow-ups */
import { withPrincipal } from '../../../../../bootstrap/bootstrap-public.server.ts'
import { performFollowUp } from '../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { followUpContract } from '../../../../../contexts/collaboration/contracts/repository-issue-follow-up.contract.ts'
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/http-json-endpoint.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, followUpContract, (input) =>
    withPrincipal(request, input, performFollowUp),
  )
}
