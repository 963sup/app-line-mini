/** @publicHttpRoute /api/finance/claims */
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import { performExpenseClaim } from '../../../../bootstrap/operations/finance/expense-claim.server.ts'
import { contract } from '../../../../contexts/finance/contracts/operations/expense-claim/expense-claim.contract.ts'
import { contractJsonEndpoint } from '../../../../infrastructure/http/response/json-endpoint.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, contract, (input) =>
    withPrincipal(request, input, performExpenseClaim),
  )
}
