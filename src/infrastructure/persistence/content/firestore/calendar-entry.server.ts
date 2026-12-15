import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  CalendarEntry,
  CalendarEntryStore,
} from '../../../../contexts/content/contracts/persistence.ts'

/** Keep the historical key for LINE records. Standalone rows must stay inaccessible. */
export function calendarEntryStore(
  db: Firestore,
  transaction: Transaction,
  scope: {
    ownerId: string
    repositoryId: string
    id: string
    ownerGeneration: number
    source: { policyId: string; origin: 'message' | 'candidate'; id: string; version: number }
  },
): CalendarEntryStore {
  const key = stableTupleKey([scope.ownerId, scope.repositoryId, scope.id])
  const ref = db.collection('scheduleCalendarEntries').doc(key)
  return {
    async read() {
      const stored = (await transaction.get(ref)).data() as
        | { value: CalendarEntry; ownerGeneration: number; source?: unknown }
        | undefined
      if (stored && (stored.ownerGeneration !== scope.ownerGeneration || !stored.source))
        return null
      return stored?.value
    },
    save(value) {
      transaction.set(ref, { ...scope, value })
    },
  }
}
