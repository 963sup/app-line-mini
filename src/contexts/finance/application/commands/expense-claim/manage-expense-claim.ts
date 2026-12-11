import {
  changeExpenseClaim,
  isConversationClaimId,
  type ExpenseClaimCommand,
  type ExpenseClaim,
} from '../../../domain/expense-claim/expense-claim.ts'
import type { ExpenseClaimStore } from '../../ports/out/expense-claim/expense-claim-store.ts'

/** Authorization facts and the versioned record must come from the same transaction. */
export async function manageExpenseClaim(
  command: ExpenseClaimCommand,
  {
    canManage,
    organizationMember,
    archived,
    subject,
  }: {
    canManage: boolean
    organizationMember: boolean
    archived: boolean
    subject: string
  },
  store: ExpenseClaimStore,
  evidenceExists: (reference: ExpenseClaim['evidence']) => Promise<boolean>,
) {
  if (!organizationMember) return { status: 'forbidden' } as const
  const current = await store.read()
  if (current === null) return { status: 'not-found' } as const
  if (command.action === 'read') {
    if (!current) return { status: 'not-found' } as const
    if (!canManage && current.submitter !== subject) return { status: 'not-found' } as const
    if (!(await evidenceExists(current.evidence))) return { status: 'not-found' } as const
    return { status: 'ok', record: current } as const
  }
  if (command.action === 'submit' && isConversationClaimId(command.id))
    return { status: 'forbidden' } as const
  if (archived || (!canManage && command.action !== 'submit'))
    return { status: 'forbidden' } as const
  const next = changeExpenseClaim(current, command, subject)
  if (!next) return { status: 'conflict' } as const
  if (command.action !== 'reject' && !(await evidenceExists(next.evidence)))
    return { status: 'invalid' } as const
  if (next !== current) store.save(next)

  return { status: 'ok', record: next } as const
}
