import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../integrations/firebase-admin/firestore/unit-of-work.server.ts'
import type { RepositoryProvider, RepositoryScope } from './repository.server.ts'

import type { WriteEvidenceReference } from '../../../../contexts/repository/contracts/persistence.ts'

export function issueEvidenceWriter(
  firestoreRepositories: RepositoryProvider,
  resolveEvidence: (
    db: Firestore,
  ) => (
    tx: Transaction,
    repositoryId: string,
    reference: Parameters<WriteEvidenceReference>[0],
  ) => Promise<boolean>,
  db: Firestore,
  scope: RepositoryScope,
): WriteEvidenceReference {
  const repositories = firestoreRepositories(db)
  const evidence = db.collection('issueEvidence')
  const resolve = resolveEvidence(db)
  return (command) =>
    runFirestoreTransaction(db, async (transaction) => {
      const { issueId, fileId, revisionId, action } = command
      const { repositoryId } = scope
      const repository = await repositories.scope(transaction, scope)
      if (!repository || repository.archived) return false
      const issue = await transaction.get(db.collection('issues').doc(issueId))
      if (
        issue.get('repositoryId') !== repositoryId ||
        !(await resolve(transaction, repositoryId, command))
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
