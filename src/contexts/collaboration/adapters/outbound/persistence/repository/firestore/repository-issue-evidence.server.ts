import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import type { RepositoryAccessTarget } from '../../../../../contracts/repository-public.api.ts'

import type { WriteEvidenceReference } from '../../../../../contracts/repository-persistence.api.ts'

export function issueEvidenceWriter(
  firestoreRepositories: (db: Firestore) => {
    scope: (
      tx: Transaction,
      target: RepositoryAccessTarget,
    ) => Promise<{ archived: boolean } | undefined>
  },
  resolveEvidence: (
    attempt: TransactionScope,
    repositoryId: string,
    fileId: string,
    revisionId: string,
  ) => Promise<boolean>,
  db: Firestore,
  scope: RepositoryAccessTarget,
): WriteEvidenceReference {
  const repositories = firestoreRepositories(db)
  const evidence = db.collection('issueEvidence')
  return (command) =>
    runFirestoreTransaction(db, async (transaction, attempt) => {
      const { issueId, fileId, revisionId, action } = command
      const { repositoryId } = scope
      const repository = await repositories.scope(transaction, scope)
      if (!repository || repository.archived) return false
      const issue = await transaction.get(db.collection('issues').doc(issueId))
      if (
        issue.get('repositoryId') !== repositoryId ||
        !issueId.trim() ||
        !(await resolveEvidence(attempt, repositoryId, fileId, revisionId))
      )
        return false
      const reference = evidence.doc(stableTupleKey([issueId, revisionId]))
      if (action === 'link')
        transaction.set(reference, { repositoryId, issueId, fileId, revisionId })
      else {
        if (!(await transaction.get(reference)).exists) return false
        transaction.delete(reference)
      }
      return true
    })
}
