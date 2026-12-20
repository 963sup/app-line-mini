import { matchesRepositoryRecord } from '../../firestore/firestore-repository-record.server.ts'
import { stableTupleKey } from '../../firestore/firestore-stable-tuple-key.server.ts'
import type { TransactionScope } from '../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import type {
  KnowledgeEntry,
  KnowledgeEntryStore,
} from '../../../../contexts/operations/contracts/resource-persistence.api.ts'

export function knowledgeEntryStore(
  scope: TransactionScope,
  { ownerId, repositoryId, id }: { ownerId: string; repositoryId: string; id: string },
  ownerGeneration: number,
): KnowledgeEntryStore {
  const { db, transaction: tx } = firestoreTransaction(scope)
  const key = stableTupleKey([ownerId, repositoryId, id])
  const reference = db.collection('knowledgeEntries').doc(key)
  return {
    async read() {
      const record = (await tx.get(reference)).data() as
        | (KnowledgeEntry & { ownerGeneration: number })
        | undefined
      if (
        record &&
        !matchesRepositoryRecord(record, { ownerId, repositoryId, id, ownerGeneration })
      )
        return null
      return record
    },
    save(record) {
      tx.set(reference, { ...record, ownerId, repositoryId, ownerGeneration })
    },
  }
}
