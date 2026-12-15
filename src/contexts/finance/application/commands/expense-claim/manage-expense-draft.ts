import {
  expenseMinorUnits,
  expenseSubmission,
  validExpenseDraft,
} from '../../../domain/expense-claim/expense-draft.ts'
import type {
  ExpenseDraft,
  PersonalExpenseDraft,
} from '../../../domain/expense-claim/expense-draft.ts'
import { changeExpenseClaim } from '../../../domain/expense-claim/expense-claim.ts'
import type { ExpenseClaim } from '../../../domain/expense-claim/expense-claim.ts'
import type { ExpenseClaimStore } from '../../ports/out/expense-claim/expense-claim-store.ts'
import { manageExpenseClaim } from './manage-expense-claim.ts'

export type ExpenseDraftStore<TDraft extends ExpenseDraft = ExpenseDraft> = {
  /** Null blocks access to an ID from an earlier ownership generation. */
  read: () => Promise<TDraft | undefined | null>
  save: (record: TDraft) => void
  remove: () => void
}

/** Update only the displayed personal draft revision; preserve any fixed receipt. */
export async function saveUserExpenseDraft(
  input: Pick<PersonalExpenseDraft, 'id' | 'title' | 'amount' | 'currency'> & { version?: number },
  subject: string,
  store: ExpenseDraftStore<PersonalExpenseDraft>,
) {
  const current = await store.read()
  if (current === null || current?.version !== input.version) return { status: 'conflict' } as const
  const draft = {
    ...current,
    ...input,
    sourceSubject: subject,
    state: 'awaiting-evidence',
    version: (current?.version ?? 0) + 1,
  } satisfies PersonalExpenseDraft
  if (!validExpenseDraft(draft)) return { status: 'invalid' } as const
  store.save(draft)
  return { status: 'ok', draft } as const
}

export async function attachUserExpenseReceipt(
  version: number,
  store: ExpenseDraftStore<PersonalExpenseDraft>,
  attach: () => NonNullable<PersonalExpenseDraft['receipt']>,
) {
  const current = await store.read()
  if (!current) return { status: 'not-found' } as const
  if (current.version !== version) return { status: 'conflict' } as const
  const draft = { ...current, receipt: attach(), version: version + 1 }
  store.save(draft)
  return { status: 'ok', draft } as const
}

/** Replace the exact personal draft version with a claim against its nominated payer. */
export async function submitUserExpenseDraft(
  input: { id: string; version: number; payerId: string },
  access: Parameters<typeof manageExpenseClaim>[1],
  stores: { draft: ExpenseDraftStore<PersonalExpenseDraft>; claim: ExpenseClaimStore },
  evidenceExists: Parameters<typeof manageExpenseClaim>[3],
) {
  if (!access.organizationMember) return { status: 'forbidden' } as const
  const prior = await stores.claim.read()
  if (prior)
    return prior.payerId === input.payerId
      ? ({ status: 'ok', record: prior } as const)
      : ({ status: 'conflict' } as const)
  const draft = await stores.draft.read()
  if (!draft) return { status: 'not-found' } as const
  if (draft.version !== input.version) return { status: 'conflict' } as const
  const { currency, receipt, title } = draft
  if (!['TWD', 'USD', 'JPY'].includes(currency)) return { status: 'invalid' } as const
  const amount = expenseMinorUnits(draft.amount, currency)
  if (amount === undefined || !receipt) return { status: 'invalid' } as const
  const result = await manageExpenseClaim(
    {
      id: input.id,
      ownerId: access.subject,
      payerId: input.payerId,
      action: 'submit',
      description: title,
      amount,
      currency,
      evidence: { fileId: receipt.fileId, revisionId: receipt.revisionId },
    },
    access,
    stores.claim,
    evidenceExists,
  )
  if (result.status === 'ok') stores.draft.remove()
  return result
}

type Scope = {
  ownerId: string
  repositoryId: string
  source: Omit<NonNullable<ExpenseClaim['conversationSource']>, 'originalAmount'>
}

/** Fixing evidence and replacing the draft with its formal claim are one atomic operation. */
export async function manageExpenseDraft(
  command: { action: 'read' | 'adopt' } | { action: 'submit'; evidence: ExpenseClaim['evidence'] },
  facts: ExpenseDraft,
  access: { canManage: boolean; organizationMember: boolean; archived: boolean; subject: string },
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
  if (current === null || (current && current.sourceSubject !== access.subject))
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

type PersonalExpenseIntent = (
  | ({ action: 'createDraft'; version?: never } & {
      title: string
      amount: string
      currency: ExpenseClaim['currency']
    })
  | ({ action: 'updateDraft'; version: number } & {
      title: string
      amount: string
      currency: ExpenseClaim['currency']
    })
  | {
      action: 'attachReceipt'
      version: number
      receipt: { name: string; mediaType: string; data: string }
    }
  | { action: 'submitPersonal'; payerId: string; version: number }
  | { action: 'approvePersonal' | 'rejectPersonal'; submitter: string; version: number }
) & { id: string }

/** All personal draft/claim checks and evidence writes participate in the caller's one transaction. */
export async function managePersonalExpense(
  input: PersonalExpenseIntent,
  subject: string,
  ports: {
    stores: (
      userId: string,
      id: string,
    ) => { draft: ExpenseDraftStore<PersonalExpenseDraft>; claim: ExpenseClaimStore }
    prepareReceipt: (receipt: {
      name: string
      mediaType: string
      data: string
    }) => (() => NonNullable<PersonalExpenseDraft['receipt']>) | undefined
    evidenceExists: (userId: string, ref: ExpenseClaim['evidence']) => Promise<boolean>
    payerAccess: (payerId: string) => Promise<{ canManage: boolean } | undefined>
  },
) {
  const userId = 'submitter' in input ? input.submitter : subject
  const stores = ports.stores(userId, input.id)
  const checkReceipt = (reference: ExpenseClaim['evidence']) =>
    ports.evidenceExists(userId, reference)
  if (
    input.action === 'createDraft' ||
    input.action === 'updateDraft' ||
    input.action === 'attachReceipt'
  ) {
    if (await stores.claim.read()) return { status: 'conflict' } as const
    if (input.action !== 'attachReceipt') {
      const { id, title, amount, currency } = input
      const version = input.action === 'updateDraft' ? input.version : undefined
      return saveUserExpenseDraft({ id, title, amount, currency, version }, subject, stores.draft)
    }
    const attach = ports.prepareReceipt(input.receipt)
    if (!attach) return { status: 'invalid' } as const
    return attachUserExpenseReceipt(input.version, stores.draft, attach)
  }
  const payerId =
    input.action === 'submitPersonal' ? input.payerId : (await stores.claim.read())?.payerId
  if (!payerId?.startsWith('organization:')) return { status: 'forbidden' } as const
  const owner = await ports.payerAccess(payerId)
  const access = {
    subject,
    archived: false,
    canManage: owner?.canManage === true,
    organizationMember: owner !== undefined,
  }
  if (input.action === 'submitPersonal')
    return submitUserExpenseDraft(input, access, stores, checkReceipt)
  return manageExpenseClaim(
    {
      ownerId: userId,
      id: input.id,
      action: input.action === 'approvePersonal' ? 'approve' : 'reject',
      version: input.version,
    },
    access,
    stores.claim,
    checkReceipt,
  )
}
