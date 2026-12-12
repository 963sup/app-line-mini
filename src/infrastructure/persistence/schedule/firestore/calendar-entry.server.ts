import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import { ownerGenerationPage } from '../../firestore/owner-generation-page.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  CalendarEntry,
  CalendarEntryStore,
} from '../../../../contexts/schedule/contracts/persistence.ts'

export function calendarEntryStore(
  db: Firestore,
  transaction: Transaction,
  scope: {
    ownerId: string
    repositoryId: string
    id: string
    ownerGeneration: number
    source?: { policyId: string; origin: 'message' | 'candidate'; id: string; version: number }
  },
): CalendarEntryStore {
  const key = stableTupleKey([scope.ownerId, scope.repositoryId, scope.id])
  const ref = db.collection('scheduleCalendarEntries').doc(key)
  return {
    async read() {
      const stored = (await transaction.get(ref)).data() as
        { value: CalendarEntry; ownerGeneration: number; source?: unknown } | undefined
      if (
        stored &&
        (stored.ownerGeneration !== scope.ownerGeneration || !!stored.source !== !!scope.source)
      )
        return null
      return stored?.value
    },
    save(value) {
      transaction.set(ref, { ...scope, value })
    },
  }
}

export async function listNativeCalendarEntries(
  db: Firestore,
  tx: Transaction,
  scope: { ownerId: string; repositoryId: string; ownerGeneration: number },
  cursor?: string,
) {
  const page = await ownerGenerationPage(
    tx,
    db.collection('scheduleCalendarEntries'),
    scope,
    cursor,
  )
  return {
    records: page.records.flatMap((row) =>
      row.value && !row.source ? [row.value as CalendarEntry] : [],
    ),
    nextCursor: page.nextCursor,
  }
}
