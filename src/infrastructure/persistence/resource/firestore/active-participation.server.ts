import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type { ActiveCheckIn } from '../../../../contexts/resource/contracts/persistence.ts'

/** Bind the global Human pairing pointer to the caller's original transaction and subject. */
export function activeParticipationPointer(db: Firestore, tx: Transaction, subject: string) {
  const ref = db.collection('activeCheckIns').doc(subject)
  return {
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
