import type * as v from 'valibot'
import {
  adminFirestore,
  firestoreTransaction,
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../infrastructure/index.server.ts'
import {
  listUserExpenses,
  userExpense,
} from '../../../infrastructure/persistence/resource/firestore/user-expense.server.ts'
import {
  decodeExpenseReceipt,
  expenseReceiptExists,
  saveExpenseReceipt,
} from '../../../infrastructure/persistence/resource/firestore/expense-receipt.server.ts'
import { managePersonalExpense } from '../../../contexts/resource/contracts/application.ts'
import type { contract } from '../../../contexts/resource/contracts/operations/expense-claim/expense-claim.contract.ts'
import type { Principal } from '../../../core/identity/principal.ts'
import { matchesRequiredSubject } from '../../../core/authorization/expected-subject.ts'
import { readResourceOwnerAccess } from '../iam/resource-owner-access.server.ts'
import { readAccountMembershipsInScope } from '../account/collaboration.server.ts'

type Input = Extract<v.InferOutput<typeof contract.input>, { expectedSubject: string }>

/** Bind the personal Expense transaction to the Finance and Content source ports. */
export function performUserExpense({ subject }: Principal, input: Input, db = adminFirestore()) {
  if (!matchesRequiredSubject(subject, input.expectedSubject))
    return Promise.resolve({ status: 'forbidden' } as const)
  if (input.action === 'personal')
    return readFirestoreSnapshot(db, async (scope) => {
      const { transaction: tx } = firestoreTransaction(scope)
      const memberships = await readAccountMembershipsInScope(scope, subject)
      const rows = await listUserExpenses(db, tx, subject)
      return {
        status: 'ok',
        payers: memberships
          .filter(({ id }) => id.startsWith('organization:'))
          .map(({ id, name }) => ({ id, name })),
        drafts: rows.flatMap(({ draft }) => (draft ? [draft] : [])),
        claims: rows.flatMap(({ claim }) => (claim ? [claim] : [])),
      } as const
    })
  const { id } = input
  return firestoreUnitOfWork(db).run((scope) => {
    const { transaction: tx } = firestoreTransaction(scope)
    return managePersonalExpense(input, subject, {
      stores: (userId, inputId) => userExpense(db, tx, userId, inputId),
      evidenceExists: (userId, reference) => expenseReceiptExists(db, tx, userId, reference),
      payerAccess: (payerId) => readResourceOwnerAccess(subject, payerId, scope),
      prepareReceipt: (receipt) => {
        const bytes = decodeExpenseReceipt(receipt)
        return bytes
          ? () =>
              saveExpenseReceipt(db, tx, subject, id, {
                name: receipt.name,
                mediaType: receipt.mediaType,
                bytes,
              })
          : undefined
      },
    })
  })
}
