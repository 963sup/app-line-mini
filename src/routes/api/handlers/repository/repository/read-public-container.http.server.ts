/** @publicHttpRoute /api/repository/read-public-container */
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { readPublicContainerContract } from '../../../../../contexts/collaboration/repository/contracts/operations/repository/read-public-container.contract.ts'
import { readPublicRepositorySummary } from '../../../../../bootstrap/operations/repository/index.server.ts'

export function GET({ request }: { request: Request }) {
  return contractJsonEndpoint(request, readPublicContainerContract, readPublicRepositorySummary)
}
