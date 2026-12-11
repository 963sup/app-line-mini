import { createHash } from 'node:crypto'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  RestrictedAnnouncement,
  RestrictedAnnouncementStore,
} from '../../../../contexts/content/contracts/persistence.ts'

export function restrictedAnnouncementStore(
  db: Firestore,
  transaction: Transaction,
  scope: {
    ownerId: string
    repositoryId: string
    id: string
    ownerGeneration: number
    source: { policyId: string; origin: 'message' | 'candidate'; id: string; version: number }
  },
): RestrictedAnnouncementStore {
  const key = createHash('sha256')
    .update(
      JSON.stringify(['restricted-announcement', scope.ownerId, scope.repositoryId, scope.id]),
    )
    .digest('hex')
  const ref = db.collection('contentAnnouncements').doc(key)
  return {
    async read() {
      const stored = (await transaction.get(ref)).data() as
        { value: RestrictedAnnouncement; ownerGeneration: number } | undefined
      if (stored && stored.ownerGeneration !== scope.ownerGeneration) return null
      return stored?.value
    },
    save(value) {
      transaction.set(ref, { ...scope, value })
    },
  }
}
