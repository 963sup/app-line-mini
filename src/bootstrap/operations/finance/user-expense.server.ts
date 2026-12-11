import type * as v from 'valibot'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { withFirestoreTransactionScope } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import {
  userExpense,
  listUserExpenses,
} from '../../../infrastructure/persistence/finance/firestore/user-expense.server.ts'
import {
  expenseReceiptExists,
  saveExpenseReceipt,
  decodeExpenseReceipt,
} from '../../../infrastructure/persistence/content/firestore/expense-receipt.server.ts'
import { managePersonalExpense } from '../../../contexts/finance/contracts/application.ts'
import type { contract } from '../../../contexts/finance/contracts/operations/expense-claim/expense-claim.contract.ts'
import type { Principal } from '../../../core/identity/principal.ts'
import { matchesRequiredSubject } from '../../../core/authorization/expected-subject.ts'
import { readResourceOwnerAccess } from '../iam/resource-owner-access.server.ts'
import { readAccountMemberships } from '../account/collaboration.server.ts'

type Input = Extract<v.InferOutput<typeof contract.input>, { expectedSubject: string }>

/** Bind the personal Expense transaction to the Finance and Content source ports. */
export async function performUserExpense(
  { subject }: Principal,
  input: Input,
  db = adminFirestore(),
) {
  if (!matchesRequiredSubject(subject, input.expectedSubject))
    return { status: 'forbidden' } as const
  if (input.action === 'personal') {
    const payers = (await readAccountMemberships(subject)).filter(({ id }) =>
      id.startsWith('organization:'),
    )
    const rows = await db.runTransaction((tx) => listUserExpenses(db, tx, subject), {
      readOnly: true,
    })
    return {
      status: 'ok',
      payers,
      drafts: rows.flatMap(({ draft }) => (draft ? [draft] : [])),
      claims: rows.flatMap(({ claim }) => (claim ? [claim] : [])),
    } as const
  }
  const { id } = input
  return db.runTransaction((tx) =>
    withFirestoreTransactionScope(db, tx, (scope) =>
      managePersonalExpense(input, subject, {
        stores: (userId, id) => userExpense(db, tx, userId, id),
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
      }),
    ),
  )
}
