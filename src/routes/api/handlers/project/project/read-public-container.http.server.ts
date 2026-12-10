/** @publicHttpRoute /api/project/read-public-container */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { readPublicProjectSummaryContract as contract } from '../../../../../contexts/project/contracts/operations/project/read-public-container.contract.ts'
import { readPublicProjectSummary } from '../../../../../bootstrap/operations/project/project/read-public-container.server.ts'
export function GET({ request }: { request: Request }) {
  return contractJsonEndpoint(request, contract, readPublicProjectSummary)
}
