import { expenseClaimRepositoryAccess } from './resource-expense-claim-access.service.ts'
import type { ExpenseClaimAccess } from './resource-expense-claim-access.service.ts'
import type { ExpenseDraftStore } from '../ports/outbound/resource-expense-draft-store.out-port.ts'
import {
  changeExpenseClaim,
  conversationClaimId,
  expenseSubmission,
  validExpenseDraft,
} from '../contracts/resource-public.api.ts'
import type { ExpenseClaim, ExpenseDraft } from '../contracts/resource-public.api.ts'
import type { ExpenseClaimStore } from '../ports/outbound/resource-expense-claim-store.out-port.ts'

type Scope = {
  ownerId: string
  repositoryId: string
  source: Omit<NonNullable<ExpenseClaim['conversationSource']>, 'originalAmount'>
}

/** Fixing evidence and replacing the draft with its formal claim are one atomic operation. */
export async function manageConversationExpense(
  command: { action: 'read' | 'adopt' } | { action: 'submit'; evidence: ExpenseClaim['evidence'] },
  facts: ExpenseDraft,
  access: ExpenseClaimAccess,
  scope: Scope,
  store: ExpenseDraftStore,
  claims: ExpenseClaimStore,
  evidenceExists: (ref: ExpenseClaim['evidence']) => Promise<boolean>,
) {
  if (
    !access.canManage ||
    !access.organizationMember ||
    facts.sourceSubject !== access.subject ||
    access.archived
  )
    return { status: 'forbidden' } as const
  const claim = await claims.read()
  if (claim === null) return { status: 'forbidden' } as const
  if (claim) {
    const source = claim.conversationSource
    if (
      !source ||
      claim.id !== conversationClaimId(facts.id) ||
      claim.submitter !== access.subject ||
      source.policyId !== scope.source.policyId ||
      source.origin !== scope.source.origin ||
      source.id !== scope.source.id ||
      source.version !== scope.source.version
    )
      return { status: 'conflict' } as const
    if (
      command.action === 'submit' &&
      (command.evidence.fileId !== claim.evidence.fileId ||
        command.evidence.revisionId !== claim.evidence.revisionId)
    )
      return { status: 'conflict' } as const
    // An existing claim without valid evidence must not fall back to the unadopted projection.
    if (!(await evidenceExists(claim.evidence)))
      return { status: command.action === 'read' ? 'inactive' : 'invalid' } as const
    return {
      status: 'ok',
      record: {
        title: claim.description,
        amount: source.originalAmount,
        currency: claim.currency,
        state: claim.state,
        version: claim.version,
      },
    } as const
  }
  const current = await store.read()
  if (
    current === null ||
    (current && (current.id !== facts.id || current.sourceSubject !== access.subject))
  )
    return { status: 'forbidden' } as const
  if (command.action === 'read')
    return current
      ? ({ status: 'ok', record: current } as const)
      : ({ status: 'not-found' } as const)
  const draft = current ?? facts
  if (command.action === 'submit') {
    const input = expenseSubmission(draft, scope, command.evidence)
    if (!input || !(await evidenceExists(input.evidence))) return { status: 'invalid' } as const
    const next = changeExpenseClaim(undefined, input, access.subject)
    if (!next) return { status: 'invalid' } as const
    claims.save({ ...next, conversationSource: { ...scope.source, originalAmount: draft.amount } })
    if (current) store.remove()
    return { status: 'ok', record: { ...draft, state: next.state, version: next.version } } as const
  }
  if (!current) {
    if (!validExpenseDraft(draft)) return { status: 'invalid' } as const
    store.save(draft)
  }
  return { status: 'ok', record: draft } as const
}

/** Resolve the one formal claim for this reviewed source, disclosing its key only after success. */
export async function applyConversationClaim(
  command: Parameters<typeof manageConversationExpense>[0],
  facts: ExpenseDraft,
  location: Scope & { id: string },
  subject: string,
  repository: Parameters<typeof expenseClaimRepositoryAccess>[0] | undefined,
  stores: {
    draft: ExpenseDraftStore
    claim: (id: string) => ExpenseClaimStore
    evidence: (ref: ExpenseClaim['evidence']) => Promise<boolean>
  },
) {
  if (!repository) return { status: 'forbidden' } as const
  const claimId = conversationClaimId(location.id)
  const result = await manageConversationExpense(
    command,
    facts,
    expenseClaimRepositoryAccess(repository, subject),
    location,
    stores.draft,
    stores.claim(claimId),
    stores.evidence,
  )
  return result.status === 'ok' ? { ...result, claimId } : result
}
