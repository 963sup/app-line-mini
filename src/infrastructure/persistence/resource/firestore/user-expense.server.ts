import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  ExpenseClaim,
  PersonalExpenseDraft,
} from '../../../../contexts/resource/contracts/persistence.ts'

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

export function userExpense(db: Firestore, tx: Transaction, userId: string, id: string) {
  const collection = db.collection('financeExpenseClaims')
  const draft = collection.doc(userExpenseKey('draft', userId, id))
  const claim = collection.doc(userExpenseKey('claim', userId, id))
  return {
    draft: {
      async read() {
        const row = readUserExpense(await tx.get(draft), userId)
        if (row === undefined) return
        return row?.draft ?? null
      },
      save(value: PersonalExpenseDraft) {
        tx.set(draft, { userId, draft: value })
      },
      remove() {
        tx.delete(draft)
      },
    },
    claim: {
      async read() {
        const row = readUserExpense(await tx.get(claim), userId)
        if (row === undefined) return
        return row?.claim ?? null
      },
      save(value: ExpenseClaim) {
        tx.set(claim, { userId, claim: value })
      },
    },
  }
}

export async function listUserExpenses(db: Firestore, tx: Transaction, userId: string) {
  const rows = await tx.get(db.collection('financeExpenseClaims').where('userId', '==', userId))
  return rows.docs.flatMap((snapshot) => {
    const row = readUserExpense(snapshot, userId)
    return row ? [row] : []
  })
}
