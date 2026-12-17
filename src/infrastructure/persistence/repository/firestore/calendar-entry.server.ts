import { readToolValue } from '../../firestore/repository-record.server.ts'
import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  CalendarEntry,
  CalendarEntryStore,
  ConfirmedToolLocation,
} from '../../../../contexts/repository/contracts/persistence.ts'

/** Keep the historical key for LINE records. Standalone rows must stay inaccessible. */
export function calendarEntryStore(
  db: Firestore,
  transaction: Transaction,
  scope: ConfirmedToolLocation,
): CalendarEntryStore {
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
