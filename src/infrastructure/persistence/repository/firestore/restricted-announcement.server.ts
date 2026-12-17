import { readToolValue } from '../../firestore/repository-record.server.ts'
import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  ConfirmedToolLocation,
  RestrictedAnnouncement,
  RestrictedAnnouncementStore,
} from '../../../../contexts/repository/contracts/persistence.ts'

export function restrictedAnnouncementStore(
  db: Firestore,
  transaction: Transaction,
  scope: ConfirmedToolLocation,
): RestrictedAnnouncementStore {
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
