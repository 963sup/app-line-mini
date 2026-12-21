import {
  changeExpenseClaim,
  expenseMinorUnits,
  isConversationClaimId,
} from '../contracts/resource-public.api.ts'
import type { ExpenseClaim, ExpenseClaimCommand } from '../contracts/resource-public.api.ts'
import type { ExpenseClaimStore } from '../ports/outbound/resource-expense-claim-store.out-port.ts'
import { expenseClaimAccess, readExpenseClaim } from './resource-expense-claim-access.service.ts'
import type { ExpenseClaimAccess } from './resource-expense-claim-access.service.ts'

export type MajorSubmission = Omit<Extract<ExpenseClaimCommand, { action: 'submit' }>, 'amount'> & {
  amount: string
}

/** Authorization facts and the versioned record must come from the same transaction. */
export async function manageExpenseClaim(
  command: ExpenseClaimCommand | MajorSubmission,
  access: ExpenseClaimAccess,
  store: ExpenseClaimStore,
  evidenceExists: (reference: ExpenseClaim['evidence']) => Promise<boolean>,
) {
  const { canManage, subject } = access
  const { canRead, canWrite } = expenseClaimAccess(access)
  if (!canRead) return { status: 'forbidden' } as const
  // The direct entry accepts major units; all state decisions use normalized minor units.
  if (command.action === 'submit') {
    let amount = command.amount
    if (typeof amount === 'string') {
      const converted = expenseMinorUnits(amount, command.currency)
      if (converted === undefined) return { status: 'invalid' } as const
      amount = converted
    }
    command = { ...command, amount }
  }
  const current = await store.read()
  if (current === null) return { status: 'not-found' } as const
  if (command.action === 'read') {
    if (
      !current ||
      current.id !== command.id ||
      !(await readExpenseClaim(current, access, evidenceExists))
    )
      return { status: 'not-found' } as const
    return { status: 'ok', record: current } as const
  }
  if (command.action === 'submit' && isConversationClaimId(command.id))
    return { status: 'forbidden' } as const
  if (!canWrite || (!canManage && command.action !== 'submit'))
    return { status: 'forbidden' } as const
  const next = changeExpenseClaim(current, command, subject)
  if (!next) return { status: 'conflict' } as const
  if (command.action !== 'reject' && !(await evidenceExists(next.evidence)))
    return { status: 'invalid' } as const
  if (next !== current) store.save(next)

  return { status: 'ok', record: next } as const
}
