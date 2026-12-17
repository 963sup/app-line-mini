import type { ConfirmedToolLocation } from '../../../../contexts/repository/contracts/persistence.ts'
import { readToolValue } from '../../firestore/repository-record.server.ts'
import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  ExpenseDraft,
  ExpenseDraftStore,
} from '../../../../contexts/resource/contracts/persistence.ts'

export function expenseDraftStore(
  db: Firestore,
  transaction: Transaction,
  scope: ConfirmedToolLocation,
): ExpenseDraftStore {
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
