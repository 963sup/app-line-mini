import type { UnitOfWork } from '../../../core/transaction/transaction-unit-of-work.core.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { readPersonalExpenses } from './resource-read-personal-expenses.query.ts'
import type { ExpenseClaimAccess } from './resource-expense-claim-access.service.ts'
import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'
import type { ExpenseDraftStore } from '../ports/outbound/resource-expense-draft-store.out-port.ts'
import { expenseMinorUnits, validExpenseDraft } from '../contracts/resource-public.api.ts'
import type { ExpenseClaim, PersonalExpenseDraft } from '../contracts/resource-public.api.ts'
import type { ExpenseClaimStore } from '../ports/outbound/resource-expense-claim-store.out-port.ts'
import { manageExpenseClaim } from './resource-manage-expense-claim.command.ts'

/** Update only the displayed personal draft revision; preserve any fixed receipt. */
async function saveUserExpenseDraft(
  input: Pick<PersonalExpenseDraft, 'id' | 'title' | 'amount' | 'currency'> & { version?: number },
  subject: string,
  store: ExpenseDraftStore<PersonalExpenseDraft>,
) {
  const current = await store.read()
  if (
    current === null ||
    current?.version !== input.version ||
    (current &&
      (current.id !== input.id ||
        current.sourceSubject !== subject ||
        !canAdvanceVersion(current.version)))
  )
    return { status: 'conflict' } as const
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

async function attachUserExpenseReceipt(
  { id, version }: { id: string; version: number },
  subject: string,
  store: ExpenseDraftStore<PersonalExpenseDraft>,
  attach: () => NonNullable<PersonalExpenseDraft['receipt']>,
) {
  const current = await store.read()
  if (!current) return { status: 'not-found' } as const
  if (
    current.id !== id ||
    current.sourceSubject !== subject ||
    current.version !== version ||
    !canAdvanceVersion(version)
  )
    return { status: 'conflict' } as const
  const draft = { ...current, receipt: attach(), version: version + 1 }
  store.save(draft)
  return { status: 'ok', draft } as const
}

/** Replace the exact personal draft version with a claim against its nominated payer. */
async function submitUserExpenseDraft(
  input: { id: string; version: number; payerId: string },
  access: ExpenseClaimAccess,
  stores: { draft: ExpenseDraftStore<PersonalExpenseDraft>; claim: ExpenseClaimStore },
  evidenceExists: (ref: ExpenseClaim['evidence']) => Promise<boolean>,
) {
  if (!access.organizationMember) return { status: 'forbidden' } as const
  const prior = await stores.claim.read()
  if (prior === null) return { status: 'conflict' } as const
  if (prior)
    return prior.id === input.id &&
      prior.submitter === access.subject &&
      prior.payerId === input.payerId &&
      prior.submittedDraftVersion === input.version
      ? ({ status: 'ok', record: prior } as const)
      : ({ status: 'conflict' } as const)
  const draft = await stores.draft.read()
  if (!draft) return { status: 'not-found' } as const
  if (
    draft.id !== input.id ||
    draft.sourceSubject !== access.subject ||
    draft.version !== input.version
  )
    return { status: 'conflict' } as const
  const { currency, receipt, title } = draft
  const amount = expenseMinorUnits(draft.amount, currency)
  if (amount === undefined || !receipt) return { status: 'invalid' } as const
  const result = await manageExpenseClaim(
    {
      id: input.id,
      ownerId: access.subject,
      payerId: input.payerId,
      submittedDraftVersion: draft.version,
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

type PersonalExpenseIntent = (
  | (({ action: 'createDraft'; version?: never } | { action: 'updateDraft'; version: number }) &
      Pick<PersonalExpenseDraft, 'title' | 'amount' | 'currency'>)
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
  const receiptEvidenceExists = (reference: ExpenseClaim['evidence']) =>
    ports.evidenceExists(userId, reference)
  if (
    input.action === 'createDraft' ||
    input.action === 'updateDraft' ||
    input.action === 'attachReceipt'
  ) {
    if ((await stores.claim.read()) !== undefined) return { status: 'conflict' } as const
    if (input.action !== 'attachReceipt') {
      const { id, title, amount, currency } = input
      const version = input.action === 'updateDraft' ? input.version : undefined
      return saveUserExpenseDraft({ id, title, amount, currency, version }, subject, stores.draft)
    }
    const attach = ports.prepareReceipt(input.receipt)
    if (!attach) return { status: 'invalid' } as const
    return attachUserExpenseReceipt(input, subject, stores.draft, attach)
  }
  const prior = input.action === 'submitPersonal' ? undefined : await stores.claim.read()
  if (prior && (prior.id !== input.id || prior.submitter !== userId))
    return { status: 'forbidden' } as const
  const payerId = input.action === 'submitPersonal' ? input.payerId : prior?.payerId
  if (!payerId?.startsWith('organization:')) return { status: 'forbidden' } as const
  const owner = await ports.payerAccess(payerId)
  const access = {
    subject,
    archived: false,
    canManage: owner?.canManage === true,
    organizationMember: owner !== undefined,
  }
  if (input.action === 'submitPersonal')
    return submitUserExpenseDraft(input, access, stores, receiptEvidenceExists)
  return manageExpenseClaim(
    {
      ownerId: userId,
      id: input.id,
      action: input.action === 'approvePersonal' ? 'approve' : 'reject',
      version: input.version,
    },
    access,
    stores.claim,
    receiptEvidenceExists,
  )
}

/** Draft mutations need the same writable attempt as their evidence. The overview is a snapshot. */
export function operatePersonalExpense(
  subject: string,
  input: PersonalExpenseIntent | { action: 'personal' },
  ports: {
    snapshot: UnitOfWork['run']
    unitOfWork: UnitOfWork
    reader: (scope: TransactionScope) => Parameters<typeof readPersonalExpenses>[1]
    writer: (scope: TransactionScope, id: string) => Parameters<typeof managePersonalExpense>[2]
  },
) {
  if (input.action === 'personal')
    return ports.snapshot((scope) => readPersonalExpenses(subject, ports.reader(scope)))
  return ports.unitOfWork.run((scope) =>
    managePersonalExpense(input, subject, ports.writer(scope, input.id)),
  )
}
