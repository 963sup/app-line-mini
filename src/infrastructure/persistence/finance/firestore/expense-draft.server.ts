import { createHash } from 'node:crypto'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  ExpenseDraft,
  ExpenseDraftStore,
} from '../../../../contexts/finance/contracts/persistence.ts'

export function expenseDraftStore(
  db: Firestore,
  transaction: Transaction,
  scope: {
    ownerId: string
    repositoryId: string
    id: string
    ownerGeneration: number
    source: { policyId: string; origin: 'message' | 'candidate'; id: string; version: number }
  },
): ExpenseDraftStore {
  const key = createHash('sha256')
    .update(JSON.stringify(['expense-draft', scope.ownerId, scope.repositoryId, scope.id]))
    .digest('hex')
  const ref = db.collection('financeExpenseClaims').doc(key)
  return {
    async read() {
      const stored = (await transaction.get(ref)).data() as
        { value: ExpenseDraft; ownerGeneration: number } | undefined
      if (stored && stored.ownerGeneration !== scope.ownerGeneration) return null
      return stored?.value
    },
    remove() {
      transaction.delete(ref)
    },
    save(value) {
      transaction.set(ref, { ...scope, value })
    },
  }
}
