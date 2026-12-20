import { canReviewExpenseClaim } from '../contracts/resource-public.api.ts'
import type { ExpenseClaim } from '../contracts/resource-public.api.ts'

/** Resolve current disclosure eligibility and the review affordance for a claim. */
export async function readExpenseClaim(
  record: ExpenseClaim,
  { canManage, organizationMember, archived, subject }: ExpenseClaimAccess,
  evidenceExists: (reference: ExpenseClaim['evidence']) => Promise<boolean>,
) {
  if (
    !organizationMember ||
    (!canManage && record.submitter !== subject) ||
    !(await evidenceExists(record.evidence))
  )
    return
  return { record, canReview: canManage && !archived && canReviewExpenseClaim(record, subject) }
}

export type ExpenseClaimAccess = {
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
