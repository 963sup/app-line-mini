export type ExpenseClaim = {
  id: string
  version: number
  description: string
  submitter: string
  amount: number
  currency: 'TWD' | 'USD' | 'JPY'
  evidence: { fileId: string; revisionId: string }
  state: 'pending' | 'approved' | 'rejected'
  reviewer?: string
  payerId?: string
  conversationSource?: {
    policyId: string
    origin: 'message' | 'candidate'
    id: string
    version: number
    originalAmount: string
  }
}

export type ExpenseClaimReference = { ownerId: string; repositoryId: string; id: string }

export type ExpenseClaimCommand = { ownerId: string; repositoryId?: string; id: string } & (
  | { action: 'read' }
  | {
      action: 'submit'
      description: string
      amount: number
      currency: ExpenseClaim['currency']
      evidence: ExpenseClaim['evidence']
      payerId?: string
    }
  | { action: 'approve' | 'reject'; version: number }
)

/** Uses a versioned state transition for independent review. An ID is scoped by the original owner and repository. */
export function changeExpenseClaim(
  current: ExpenseClaim | undefined,
  command: Exclude<ExpenseClaimCommand, { action: 'read' }>,
  subject: string,
): ExpenseClaim | undefined {
  if (command.action === 'submit') {
    if (!Number.isSafeInteger(command.amount) || command.amount <= 0) return
    if (current)
      return current.state === 'pending' &&
        current.submitter === subject &&
        current.description === command.description &&
        current.amount === command.amount &&
        current.currency === command.currency &&
        current.payerId === command.payerId &&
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
      state: 'pending',
      version: 1,
    }
  }
  if (
    !current ||
    current.submitter === subject ||
    current.version !== command.version ||
    current.state !== 'pending'
  )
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
