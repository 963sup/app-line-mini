import { ownerGenerationPage } from '../../firestore/owner-generation-page.server.ts'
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

export async function listExpenseClaims(
  db: Firestore,
  tx: Transaction,
  scope: { ownerId: string; repositoryId: string; ownerGeneration: number },
  cursor?: string,
) {
  const page = await ownerGenerationPage(tx, db.collection('financeExpenseClaims'), scope, cursor)
  return {
    records: page.records.filter((row) => !row.value).map((row) => row as ExpenseClaim),
    nextCursor: page.nextCursor,
  }
}
