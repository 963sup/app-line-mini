import {
  matchesNativeKey,
  matchesRepositoryRecord,
} from '../../../../../../../infrastructure/persistence/firestore/firestore-repository-record.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import { ownerGenerationPage } from '../../../../../../../infrastructure/persistence/firestore/firestore-owner-generation-page.server.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import type {
  ExpenseClaim,
  ExpenseClaimStore,
} from '../../../../../contracts/resource-persistence.api.ts'

export function expenseClaimStore(
  attempt: TransactionScope,
  { ownerId, repositoryId, id }: { ownerId: string; repositoryId: string; id: string },
  ownerGeneration: number,
): ExpenseClaimStore {
  const { db, transaction: tx } = firestoreTransaction(attempt)
  const key = stableTupleKey([ownerId, repositoryId, id])
  const reference = db.collection('financeExpenseClaims').doc(key)
  return {
    async read() {
      const record = (await tx.get(reference)).data() as
        | (ExpenseClaim & { ownerGeneration: number })
        | undefined
      if (
        record &&
        !matchesRepositoryRecord(record, { ownerId, repositoryId, id, ownerGeneration })
      )
        return null
      return record
    },
    save(record) {
      tx.set(reference, { ...record, ownerId, repositoryId, ownerGeneration })
    },
  }
}

export async function listExpenseClaims(
  attempt: TransactionScope,
  scope: { ownerId: string; repositoryId: string; ownerGeneration: number },
  cursor?: string,
) {
  const { db, transaction: tx } = firestoreTransaction(attempt)
  const page = await ownerGenerationPage(
    tx,
    db.collection('financeExpenseClaims'),
    scope,
    cursor,
    (doc) => doc,
  )
  return {
    records: page.records
      .filter((doc) => !doc.get('value') && matchesNativeKey(doc, scope))
      .map((doc) => doc.data() as ExpenseClaim),
    nextCursor: page.nextCursor,
  }
}

/** Retained financial intent, allocation or expense prevents empty-container deletion.
 * Old generations remain financial facts; no cross-domain clearing or generation filter.
 */
export async function repositoryHasFinancialFacts(scope: TransactionScope, repositoryId: string) {
  const { db, transaction } = firestoreTransaction(scope)
  for (const collection of ['financeExpenseClaims', 'financeBudgets', 'financeDisbursements']) {
    if (
      !(
        await transaction.get(
          db.collection(collection).where('repositoryId', '==', repositoryId).limit(1),
        )
      ).empty
    )
      return true
  }
  return false
}
