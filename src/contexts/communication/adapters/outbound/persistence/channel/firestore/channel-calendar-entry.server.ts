import { readToolValue } from '../../../../../../../infrastructure/persistence/firestore/firestore-repository-record.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import type {
  CalendarEntry,
  CalendarEntryStore,
  ConfirmedToolLocation,
} from '../../../../../contracts/channel-persistence.api.ts'

/** Keep the historical key for LINE records. Standalone rows must stay inaccessible. */
export function calendarEntryStore(
  attempt: TransactionScope,
  scope: ConfirmedToolLocation,
): CalendarEntryStore {
  const { db, transaction } = firestoreTransaction(attempt)
  const key = stableTupleKey([scope.ownerId, scope.repositoryId, scope.id])
  const ref = db.collection('scheduleCalendarEntries').doc(key)
  return {
    async read() {
      return readToolValue<CalendarEntry>((await transaction.get(ref)).data(), scope)
    },
    save(value) {
      transaction.set(ref, { ...scope, value })
    },
  }
}
