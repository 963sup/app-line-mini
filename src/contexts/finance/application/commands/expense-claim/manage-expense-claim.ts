import {
  changeExpenseClaim,
  isConversationClaimId,
} from '../../../domain/expense-claim/expense-claim.ts'
import type {
  ExpenseClaim,
  ExpenseClaimCommand,
} from '../../../domain/expense-claim/expense-claim.ts'
import { expenseMinorUnits } from '../../../domain/expense-claim/expense-draft.ts'
import type { ExpenseClaimStore } from '../../ports/out/expense-claim/expense-claim-store.ts'

/** Resolve current disclosure eligibility and the review affordance for a claim. */
export async function readExpenseClaim(
  record: ExpenseClaim,
  { canManage, organizationMember, archived, subject }: ExpenseClaimAccess,
  evidenceExists: (reference: ExpenseClaim['evidence']) => Promise<boolean>,
) {
  if (
    !expenseClaimAccess({ organizationMember, archived }).canRead ||
    (!canManage && record.submitter !== subject) ||
    !(await evidenceExists(record.evidence))
  )
    return
  return { record, canReview: canManage && !archived && record.submitter !== subject }
}

type ExpenseClaimAccess = {
  canManage: boolean
  organizationMember: boolean
  archived: boolean
  subject: string
}

/** Translate current repository governance facts into Finance eligibility. */
export function expenseClaimRepositoryAccess(
  repository: { ownerId: string; archived: boolean; ownerAccess?: { canManage: boolean } },
  subject: string,
): ExpenseClaimAccess {
  const ownerAccess = repository.ownerId.startsWith('organization:')
    ? repository.ownerAccess
    : undefined
  return {
    organizationMember: ownerAccess !== undefined,
    canManage: ownerAccess?.canManage === true,
    archived: repository.archived,
    subject,
  }
}

/** Repository-scoped claim lists and submissions require current organization membership. */
export function expenseClaimAccess({
  organizationMember,
  archived,
}: Pick<ExpenseClaimAccess, 'organizationMember' | 'archived'>) {
  return { canRead: organizationMember, canWrite: organizationMember && !archived }
}

/** Authorization facts and the versioned record must come from the same transaction. */
export async function manageExpenseClaim(
  command: ExpenseClaimCommand,
  access: ExpenseClaimAccess,
  store: ExpenseClaimStore,
  evidenceExists: (reference: ExpenseClaim['evidence']) => Promise<boolean>,
) {
  const { canManage, subject } = access
  const { canRead, canWrite } = expenseClaimAccess(access)
  if (!canRead) return { status: 'forbidden' } as const
  const current = await store.read()
  if (current === null) return { status: 'not-found' } as const
  if (command.action === 'read') {
    if (!current || !(await readExpenseClaim(current, access, evidenceExists)))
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

/** Convert a major-unit submission after checking membership, preserving direct-entry refusal order. */
export function submitExpenseClaim(
  command: Omit<Extract<ExpenseClaimCommand, { action: 'submit' }>, 'amount'> & { amount: string },
  access: ExpenseClaimAccess,
  store: ExpenseClaimStore,
  evidenceExists: (reference: ExpenseClaim['evidence']) => Promise<boolean>,
) {
  if (!expenseClaimAccess(access).canRead) return { status: 'forbidden' } as const
  const amount = expenseMinorUnits(command.amount, command.currency)
  if (amount === undefined) return { status: 'invalid' } as const
  return manageExpenseClaim({ ...command, amount }, access, store, evidenceExists)
}
