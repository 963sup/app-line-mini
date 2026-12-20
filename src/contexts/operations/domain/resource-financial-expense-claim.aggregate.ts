import type { FixedFileReference } from './resource-information-asset.vo.ts'
import { isExpenseCurrency } from './resource-financial-expense-amount.vo.ts'
import type { ExpenseCurrency } from './resource-financial-expense-amount.vo.ts'
import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'

export type ExpenseClaim = Readonly<{
  id: string
  version: number
  description: string
  submitter: string
  amount: number
  currency: ExpenseCurrency
  evidence: FixedFileReference
  state: 'pending' | 'approved' | 'rejected'
  reviewer?: string
  payerId?: string
  submittedDraftVersion?: number
  conversationSource?: {
    policyId: string
    origin: 'message' | 'candidate'
    id: string
    version: number
    originalAmount: string
  }
}>

export type ExpenseClaimReference = Readonly<{ ownerId: string; repositoryId: string; id: string }>

export type ExpenseClaimCommand = { ownerId: string; repositoryId?: string; id: string } & (
  | { action: 'read' }
  | {
      action: 'submit'
      description: string
      amount: number
      currency: ExpenseClaim['currency']
      evidence: ExpenseClaim['evidence']
      payerId?: string
      submittedDraftVersion?: number
    }
  | { action: 'approve' | 'reject'; version: number }
)

export function canReviewExpenseClaim(record: ExpenseClaim, subject: string) {
  return (
    record.state === 'pending' && record.submitter !== subject && canAdvanceVersion(record.version)
  )
}

/** Uses a versioned state transition for independent review. An ID is scoped by the original owner and repository. */
export function changeExpenseClaim(
  current: ExpenseClaim | undefined,
  command: Exclude<ExpenseClaimCommand, { action: 'read' }>,
  subject: string,
): ExpenseClaim | undefined {
  if (current && current.id !== command.id) return
  if (command.action === 'submit') {
    if (
      !isExpenseCurrency(command.currency) ||
      !Number.isSafeInteger(command.amount) ||
      command.amount <= 0
    )
      return
    if (current)
      return current.state === 'pending' &&
        current.submitter === subject &&
        current.description === command.description &&
        current.amount === command.amount &&
        current.currency === command.currency &&
        current.payerId === command.payerId &&
        current.submittedDraftVersion === command.submittedDraftVersion &&
        current.evidence.fileId === command.evidence.fileId &&
        current.evidence.revisionId === command.evidence.revisionId
        ? current
        : undefined
    return {
      id: command.id,
      submitter: subject,
      description: command.description,
      amount: command.amount,
      currency: command.currency,
      evidence: command.evidence,
      ...(command.payerId && { payerId: command.payerId }),
      ...(command.submittedDraftVersion !== undefined && {
        submittedDraftVersion: command.submittedDraftVersion,
      }),
      state: 'pending',
      version: 1,
    }
  }
  if (!current || current.version !== command.version || !canReviewExpenseClaim(current, subject))
    return
  return {
    ...current,
    reviewer: subject,
    version: current.version + 1,
    state: command.action === 'approve' ? 'approved' : 'rejected',
  }
}

/** Reserve the source-derived ID space for the authorized draft submission operation. */
export function conversationClaimId(draftId: string) {
  return 'tools-expense:' + draftId
}

export function isConversationClaimId(id: string) {
  return /^tools-expense:[0-9a-f]{64}$/u.test(id)
}

/** Aggregate already-authorized, deduplicated source records without mixing currencies. */
export function summarizeApprovedExpenseClaims(records: ReadonlyArray<ExpenseClaim | undefined>) {
  const totals = new Map<ExpenseClaim['currency'], { count: number; amount: bigint }>()
  for (const record of records) {
    if (record?.state !== 'approved') continue
    const total = totals.get(record.currency) ?? { count: 0, amount: 0n }
    totals.set(record.currency, {
      count: total.count + 1,
      amount: total.amount + BigInt(record.amount),
    })
  }
  return [...totals.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([currency, { count, amount }]) => ({
      currency,
      count,
      minorUnits: amount.toString(),
    }))
}
