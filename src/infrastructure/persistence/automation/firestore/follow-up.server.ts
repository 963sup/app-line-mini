import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  FollowUpRun,
  FollowUpStore,
} from '../../../../contexts/automation/contracts/persistence.ts'

type Ownership = { sourceGeneration: number; destinationGeneration: number }

export function followUpStore(
  db: Firestore,
  transaction: Transaction,
  { ownerId, sourceRepositoryId, id }: Pick<FollowUpRun, 'ownerId' | 'sourceRepositoryId' | 'id'>,
  ownership: Ownership,
): FollowUpStore {
  const key = stableTupleKey([ownerId, sourceRepositoryId, id])
  const reference = db.collection('automationFollowUpRuns').doc(key)
  return {
    async read() {
      const stored = (await transaction.get(reference)).data() as
        (FollowUpRun & Ownership) | undefined
      if (!stored) return undefined
      const { sourceGeneration, destinationGeneration, ...run } = stored
      return sourceGeneration === ownership.sourceGeneration &&
        destinationGeneration === ownership.destinationGeneration
        ? run
        : null
    },
    save(run) {
      transaction.create(reference, { ...run, ...ownership })
    },
  }
}
