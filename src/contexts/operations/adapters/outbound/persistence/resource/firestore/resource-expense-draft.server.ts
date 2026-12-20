import { readToolValue } from '../../../../../../../infrastructure/persistence/firestore/firestore-repository-record.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import type { ConfirmedToolLocation } from '../../../../../../communication/contracts/channel-persistence.api.ts'
import type {
  ExpenseDraft,
  ExpenseDraftStore,
} from '../../../../../contracts/resource-persistence.api.ts'

export function expenseDraftStore(
  attempt: TransactionScope,
  scope: ConfirmedToolLocation,
): ExpenseDraftStore {
  const { db, transaction } = firestoreTransaction(attempt)
  const key = stableTupleKey(['expense-draft', scope.ownerId, scope.repositoryId, scope.id])
  const ref = db.collection('financeExpenseClaims').doc(key)
  return {
    async read() {
      return readToolValue<ExpenseDraft>((await transaction.get(ref)).data(), scope)
    },
    remove() {
      transaction.delete(ref)
    },
    save(value) {
      transaction.set(ref, { ...scope, value })
    },
  }
}
