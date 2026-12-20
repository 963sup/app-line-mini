import { readToolValue } from '../../firestore/firestore-repository-record.server.ts'
import { stableTupleKey } from '../../firestore/firestore-stable-tuple-key.server.ts'
import type { TransactionScope } from '../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import type {
  RestrictedAnnouncement,
  RestrictedAnnouncementStore,
} from '../../../../contexts/collaboration/contracts/repository-persistence.api.ts'
import type { ConfirmedToolLocation } from '../../../../contexts/communication/contracts/channel-persistence.api.ts'

export function restrictedAnnouncementStore(
  attempt: TransactionScope,
  scope: ConfirmedToolLocation,
): RestrictedAnnouncementStore {
  const { db, transaction } = firestoreTransaction(attempt)
  const key = stableTupleKey([
    'restricted-announcement',
    scope.ownerId,
    scope.repositoryId,
    scope.id,
  ])
  const ref = db.collection('contentAnnouncements').doc(key)
  return {
    async read() {
      return readToolValue<RestrictedAnnouncement>((await transaction.get(ref)).data(), scope)
    },
    save(value) {
      transaction.set(ref, { ...scope, value })
    },
  }
}
