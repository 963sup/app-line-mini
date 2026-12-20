import { readToolValue } from '../../firestore/repository-record.server.ts'
import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import { firestoreTransaction } from '../../../integrations/firebase-admin/firestore/transaction-scope.server.ts'
import type {
  CalendarEntry,
  CalendarEntryStore,
  ConfirmedToolLocation,
} from '../../../../contexts/communication/contracts/channel-persistence.api.ts'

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
