import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import type { ActiveCheckIn, Movement } from '../../../../../contracts/workforce-persistence.api.ts'

/** Bind the global Human pairing pointer to the caller's original transaction and subject. */
export function activeParticipationPointer(scope: TransactionScope, subject: string) {
  const { db, transaction: tx } = firestoreTransaction(scope)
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
