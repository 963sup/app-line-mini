/** @publicHttpRoute /api/finance/claims */
import { withPrincipal } from '../../../../../../bootstrap/index.server.ts'
import {
  performExpenseClaim,
  performExpenseClaimList,
  performExpenseClaimSummary,
  performUserExpense,
} from '../../../../../../bootstrap/operations/finance/index.server.ts'
import { expenseClaimContract } from '../../../../../../contexts/operations/resource/contracts/operations/expense-claim/expense-claim.contract.ts'
import { contractJsonEndpoint } from '../../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { matchesExpectedSubject } from '../../../../../../core/authorization/expected-subject.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, expenseClaimContract, (input) =>
    withPrincipal(request, input, (actor, command) => {
      if (command.action === 'list') return performExpenseClaimList(actor, command)
      if ('subject' in command && !matchesExpectedSubject(actor.subject, command.subject))
        return { status: 'forbidden' } as const
      if ('expectedSubject' in command) return performUserExpense(actor, command)
      return command.action === 'summarize'
        ? performExpenseClaimSummary(actor, command.references)
        : performExpenseClaim(actor, command)
    }),
  )
}
