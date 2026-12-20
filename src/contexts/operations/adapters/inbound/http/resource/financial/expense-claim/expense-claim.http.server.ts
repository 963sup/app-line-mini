/** @publicHttpRoute /api/finance/claims */
import { withPrincipal } from '../../../../../../../../bootstrap/bootstrap-public.server.ts'
import {
  performExpenseClaim,
  performExpenseClaimList,
  performExpenseClaimSummary,
  performUserExpense,
} from '../../../../../../../../bootstrap/operations/finance/finance-public.server.ts'
import { expenseClaimContract } from '../../../../../../contracts/resource-expense-claim-expense-claim.contract.ts'
import { contractJsonEndpoint } from '../../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { matchesExpectedSubject } from '../../../../../../../../core/authorization/authorization-expected-subject.core.ts'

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
