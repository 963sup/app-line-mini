import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import type {
  ExpenseClaim,
  PersonalExpenseDraft,
} from '../../../../../contracts/resource-persistence.api.ts'

function userExpenseKey(kind: 'draft' | 'claim', userId: string, id: string) {
  return stableTupleKey([kind === 'draft' ? 'User draft' : 'User claim', userId, id])
}

function readUserExpense(snapshot: FirebaseFirestore.DocumentSnapshot, userId: string) {
  const row = snapshot.data()
  if (!row) return
  if (row.userId !== userId || (row.draft === undefined) === (row.claim === undefined)) return null
  if (row.draft) {
    const draft = row.draft as PersonalExpenseDraft
    if (
      draft.sourceSubject === userId &&
      typeof draft.id === 'string' &&
      snapshot.id === userExpenseKey('draft', userId, draft.id)
    )
      return { draft }
  } else if (row.claim) {
    const claim = row.claim as ExpenseClaim
    if (
      claim.submitter === userId &&
      typeof claim.id === 'string' &&
      snapshot.id === userExpenseKey('claim', userId, claim.id)
    )
      return { claim }
  }
  return null
}

export function userExpense(scope: TransactionScope, userId: string, id: string) {
  const { db } = firestoreTransaction(scope)
  const collection = db.collection('financeExpenseClaims')
  const draft = collection.doc(userExpenseKey('draft', userId, id))
  const claim = collection.doc(userExpenseKey('claim', userId, id))
  return {
    draft: {
      async read() {
        const row = readUserExpense(
          await firestoreTransaction(scope).transaction.get(draft),
          userId,
        )
        if (row === undefined) return
        return row?.draft ?? null
      },
      save(value: PersonalExpenseDraft) {
        firestoreTransaction(scope).transaction.set(draft, { userId, draft: value })
      },
      remove() {
        firestoreTransaction(scope).transaction.delete(draft)
      },
    },
    claim: {
      async read() {
        const row = readUserExpense(
          await firestoreTransaction(scope).transaction.get(claim),
          userId,
        )
        if (row === undefined) return
        return row?.claim ?? null
      },
      save(value: ExpenseClaim) {
        firestoreTransaction(scope).transaction.set(claim, { userId, claim: value })
      },
    },
  }
}

export async function listUserExpenses(scope: TransactionScope, userId: string) {
  const { db, transaction } = firestoreTransaction(scope)
  const rows = await transaction.get(
    db.collection('financeExpenseClaims').where('userId', '==', userId),
  )
  return rows.docs.flatMap((snapshot) => {
    const row = readUserExpense(snapshot, userId)
    return row ? [row] : []
  })
}
