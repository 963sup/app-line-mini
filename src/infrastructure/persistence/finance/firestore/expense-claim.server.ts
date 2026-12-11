import { createHash } from 'node:crypto'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  ExpenseClaim,
  ExpenseClaimStore,
} from '../../../../contexts/finance/contracts/persistence.ts'

export function expenseClaimStore(
  db: Firestore,
  tx: Transaction,
  { ownerId, repositoryId, id }: { ownerId: string; repositoryId: string; id: string },
  ownerGeneration: number,
): ExpenseClaimStore {
  const key = createHash('sha256')
    .update(JSON.stringify([ownerId, repositoryId, id]))
    .digest('hex')
  const reference = db.collection('financeExpenseClaims').doc(key)
  return {
    async read() {
      const record = (await tx.get(reference)).data() as
        (ExpenseClaim & { ownerGeneration: number }) | undefined
      if (record && record.ownerGeneration !== ownerGeneration) return null
      return record
    },
    save(record) {
      tx.set(reference, { ...record, ownerId, repositoryId, ownerGeneration })
    },
  }
}
