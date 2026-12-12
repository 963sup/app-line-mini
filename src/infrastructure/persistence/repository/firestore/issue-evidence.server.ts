import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../integrations/firebase/admin/firestore/unit-of-work.server.ts'
import type { RepositoryProvider, RepositoryScope } from './repository.server.ts'

import type { Firestore } from 'firebase-admin/firestore'
import type { WriteEvidenceReference } from '../../../../contexts/repository/contracts/persistence.ts'

const key = (...parts: string[]) => stableTupleKey(parts)

export function issueEvidenceWriter(
  firestoreRepositories: RepositoryProvider,
  fileRevision: (
    db: Firestore,
  ) => (
    tx: import('firebase-admin/firestore').Transaction,
    repositoryId: string,
    fileId: string,
    revisionId: string,
  ) => Promise<unknown>,
  db: Firestore,
  scope: RepositoryScope,
): WriteEvidenceReference {
  const repositories = firestoreRepositories(db)
  const evidence = db.collection('issueEvidence')
  const revision = fileRevision(db)
  return (command) =>
    runFirestoreTransaction(db, async (transaction) => {
      const { issueId, fileId, revisionId, action } = command
      const { repositoryId } = scope
      const repository = await repositories.scope(transaction, scope)
      if (!repository || repository.archived) return false
      const issue = await transaction.get(db.collection('issues').doc(issueId))
      if (
        issue.get('repositoryId') !== repositoryId ||
        !(await revision(transaction, repositoryId, fileId, revisionId))
      )
        return false
      const reference = evidence.doc(key(issueId, revisionId))
      if (action === 'link')
        transaction.set(reference, { repositoryId, issueId, fileId, revisionId })
      else {
        if (!(await transaction.get(reference)).exists) return false
        transaction.delete(reference)
      }
      return true
    })
}
