import { createHash } from 'node:crypto'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  ExpenseClaim,
  PersonalExpenseDraft,
} from '../../../../contexts/finance/contracts/persistence.ts'

export function userExpense(db: Firestore, tx: Transaction, userId: string, id: string) {
  const collection = db.collection('financeExpenseClaims')
  const key = (kind: string) =>
    createHash('sha256')
      .update(JSON.stringify([kind, userId, id]))
      .digest('hex')
  const draft = collection.doc(key('User draft'))
  const claim = collection.doc(key('User claim'))
  return {
    draft: {
      async read() {
        return (await tx.get(draft)).data()?.draft as PersonalExpenseDraft | undefined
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
        return (await tx.get(claim)).data()?.claim as ExpenseClaim | undefined
      },
      save(value: ExpenseClaim) {
        tx.set(claim, { userId, claim: value })
      },
    },
  }
}

export async function listUserExpenses(db: Firestore, tx: Transaction, userId: string) {
  const rows = await tx.get(db.collection('financeExpenseClaims').where('userId', '==', userId))
  return rows.docs.map(
    (row) => row.data() as { draft?: PersonalExpenseDraft; claim?: ExpenseClaim },
  )
}
