import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import type {
  FollowUpRun,
  FollowUpStore,
} from '../../../../../contracts/repository-persistence.api.ts'

type Ownership = { sourceGeneration: number; destinationGeneration: number }

export function followUpStore(
  scope: TransactionScope,
  { ownerId, sourceRepositoryId, id }: Pick<FollowUpRun, 'ownerId' | 'sourceRepositoryId' | 'id'>,
  ownership: Ownership,
): FollowUpStore {
  const { db, transaction } = firestoreTransaction(scope)
  const key = stableTupleKey([ownerId, sourceRepositoryId, id])
  const reference = db.collection('automationFollowUpRuns').doc(key)
  return {
    async read() {
      const stored = (await transaction.get(reference)).data() as
        | (FollowUpRun & Ownership)
        | undefined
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
