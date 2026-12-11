/** @publicHttpRoute /api/repository/read-public-container */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { readPublicRepositorySummaryContract as contract } from '../../../../../contexts/repository/contracts/operations/repository/read-public-container.contract.ts'
import { readPublicRepositorySummary } from '../../../../../bootstrap/operations/repository/repository/read-public-container.server.ts'
export function GET({ request }: { request: Request }) {
  return contractJsonEndpoint(request, contract, readPublicRepositorySummary)
}
