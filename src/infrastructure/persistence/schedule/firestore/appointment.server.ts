import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import { firestoreTransaction } from '../../../integrations/firebase/admin/firestore/transaction-scope.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  Appointment,
  AppointmentStore,
} from '../../../../contexts/schedule/contracts/persistence.ts'

export function appointmentStore(
  db: Firestore,
  tx: Transaction,
  { ownerId, repositoryId, id }: { ownerId: string; repositoryId: string; id: string },
  ownerGeneration: number,
): AppointmentStore {
  const key = stableTupleKey([ownerId, repositoryId, id])
  const reference = db.collection('scheduleAppointments').doc(key)
  return {
    async read() {
      const record = (await tx.get(reference)).data() as
        (Appointment & { ownerGeneration: number }) | undefined
      if (record && record.ownerGeneration !== ownerGeneration) return null
      return record
    },
    save(record) {
      tx.set(reference, { ...record, ownerId, repositoryId, ownerGeneration })
    },
  }
}

/** Personal appointments use the same aggregate with identity scoped to the User. */
export function userAppointmentStore(
  db: Firestore,
  tx: Transaction,
  ownerId: string,
  id: string,
): AppointmentStore {
  const key = stableTupleKey([ownerId, id])
  const reference = db.collection('scheduleAppointments').doc(key)
  return {
    async read() {
      return (await tx.get(reference)).data() as Appointment | undefined
    },
    save(record) {
      tx.set(reference, { ...record, userId: ownerId })
    },
  }
}

export async function listUserAppointments(db: Firestore, ownerId: string) {
  const result = await db.collection('scheduleAppointments').where('userId', '==', ownerId).get()
  return result.docs
    .map((document) => document.data() as Appointment)
    .sort((first, second) => first.startsAt - second.startsAt)
}

/** Formal appointments and calendar entries have independent retained lifecycles. */
export async function repositoryHasSchedule(scope: TransactionScope, repositoryId: string) {
  const { db, transaction } = firestoreTransaction(scope)
  for (const collection of ['scheduleAppointments', 'scheduleCalendarEntries']) {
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
