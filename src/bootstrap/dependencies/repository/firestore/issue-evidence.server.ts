import { createHash } from 'node:crypto'
import type { Firestore } from 'firebase-admin/firestore'
import type { WriteEvidenceReference } from '../../../../contexts/repository/contracts/persistence.ts'
import { firestoreRepositories, type RepositoryScope } from './repository.server.ts'
import { firestoreFiles } from '../../content/firestore/files.server.ts'

const key = (...parts: string[]) => createHash('sha256').update(JSON.stringify(parts)).digest('hex')

export function issueEvidenceWriter(db: Firestore, scope: RepositoryScope): WriteEvidenceReference {
  const repositories = firestoreRepositories(db)
  const evidence = db.collection('issueEvidence')
  const { revision } = firestoreFiles(db)
  return (command) =>
    db.runTransaction(async (transaction) => {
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
