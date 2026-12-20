import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  ActiveCheckIn,
  Movement,
} from '../../../../contexts/operations/contracts/workforce-persistence.api.ts'

/** Bind the global Human pairing pointer to the caller's original transaction and subject. */
export function activeParticipationPointer(db: Firestore, tx: Transaction, subject: string) {
  const ref = db.collection('activeCheckIns').doc(subject)
  const journey = ref.collection('movement').doc('current')
  return {
    async movement() {
      return (await tx.get(journey)).data() as Movement | undefined
    },
    setMovement(value: Movement | undefined) {
      if (value) tx.create(journey, value)
      else tx.delete(journey)
    },
    async read() {
      return (await tx.get(ref)).data()
    },
    set(pointer: ActiveCheckIn) {
      tx.set(ref, pointer)
    },
    clear() {
      tx.delete(ref)
    },
  }
}
