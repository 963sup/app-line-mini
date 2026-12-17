import type * as v from 'valibot'
import {
  adminFirestore,
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../infrastructure/index.server.ts'
import {
  listUserExpenses,
  userExpense,
} from '../../../infrastructure/persistence/resource/firestore/user-expense.server.ts'
import {
  expenseReceiptExists,
  prepareExpenseReceipt,
} from '../../../infrastructure/persistence/resource/firestore/expense-receipt.server.ts'
import {
  managePersonalExpense,
  readPersonalExpenses,
} from '../../../contexts/resource/contracts/application.ts'
import type { contract } from '../../../contexts/resource/contracts/operations/expense-claim/expense-claim.contract.ts'
import type { Principal } from '../../../core/identity/principal.ts'
import { matchesRequiredSubject } from '../../../core/authorization/expected-subject.ts'
import { readResourceOwnerAccess } from '../iam/resource-owner-access.server.ts'
import { readAccountMembershipsInScope } from '../account/collaboration.server.ts'

type Input = Extract<v.InferOutput<typeof contract.input>, { expectedSubject: string }>

/** Bind the personal Expense transaction to the Financial and Information source ports. */
export function performUserExpense({ subject }: Principal, input: Input, db = adminFirestore()) {
  if (!matchesRequiredSubject(subject, input.expectedSubject))
    return Promise.resolve({ status: 'forbidden' } as const)
  if (input.action === 'personal')
    return readFirestoreSnapshot(db, (scope) =>
      readPersonalExpenses(subject, {
        memberships: (userId) => readAccountMembershipsInScope(scope, userId),
        expenses: (userId) => listUserExpenses(scope, userId),
      }),
    )
  return firestoreUnitOfWork(db).run((scope) =>
    managePersonalExpense(input, subject, {
      stores: (userId, id) => userExpense(scope, userId, id),
      evidenceExists: (userId, reference) => expenseReceiptExists(scope, userId, reference),
      payerAccess: (payerId) => readResourceOwnerAccess(subject, payerId, scope),
      prepareReceipt: (receipt) => prepareExpenseReceipt(scope, subject, input.id, receipt),
    }),
  )
}
