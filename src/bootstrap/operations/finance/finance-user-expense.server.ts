import type * as v from 'valibot'
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import {
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import {
  listUserExpenses,
  userExpense,
} from '../../../contexts/operations/adapters/outbound/persistence/resource/firestore/resource-user-expense.server.ts'
import {
  expenseReceiptExists,
  prepareExpenseReceipt,
} from '../../../contexts/operations/adapters/outbound/persistence/resource/firestore/resource-expense-receipt.server.ts'
import { operatePersonalExpense } from '../../../contexts/operations/contracts/resource-application.api.ts'
import type { expenseClaimContract } from '../../../contexts/operations/contracts/resource-expense-claim-expense-claim.contract.ts'
import type { Principal } from '../../../core/identity/identity-principal.core.ts'
import { matchesRequiredSubject } from '../../../core/authorization/authorization-expected-subject.core.ts'
import { readResourceOwnerAccess } from '../iam/iam-resource-owner-access.server.ts'
import { readAccountMembershipsInScope } from '../account/account-collaboration.server.ts'

type Input = Extract<v.InferOutput<typeof expenseClaimContract.input>, { expectedSubject: string }>

/** Bind the personal Expense transaction to the Financial and Information source ports. */
export function performUserExpense({ subject }: Principal, input: Input, db = adminFirestore()) {
  if (!matchesRequiredSubject(subject, input.expectedSubject))
    return Promise.resolve({ status: 'forbidden' } as const)
  return operatePersonalExpense(subject, input, {
    snapshot: (work) => readFirestoreSnapshot(db, work),
    unitOfWork: firestoreUnitOfWork(db),
    reader: (scope) => ({
      memberships: (userId) => readAccountMembershipsInScope(scope, userId),
      expenses: (userId) => listUserExpenses(scope, userId),
    }),
    writer: (scope, id) => ({
      stores: (userId, expenseId) => userExpense(scope, userId, expenseId),
      evidenceExists: (userId, reference) => expenseReceiptExists(scope, userId, reference),
      payerAccess: (payerId) => readResourceOwnerAccess(subject, payerId, scope),
      prepareReceipt: (receipt) => prepareExpenseReceipt(scope, subject, id, receipt),
    }),
  })
}
