import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import { firestoreTransaction } from '../../../integrations/firebase-admin/firestore/transaction-scope.server.ts'
import type { FileRevision } from '../../../../contexts/resource/contracts/persistence.ts'

/** Resolve immutable evidence in the same snapshot as the caller's source authorization. */
export async function contentFileRevisionExists(
  scope: TransactionScope,
  repositoryId: string,
  fileId: string,
  revisionId: string,
): Promise<boolean> {
  const { db, transaction } = firestoreTransaction(scope)
  return Boolean(
    await contentFileReferences(db).pinnedRevision(transaction, repositoryId, fileId, revisionId),
  )
}

/** Revision documents take their ID from the Firestore key. */
export type Revision = Omit<FileRevision, 'id'> & { repositoryId: string }

/** Readers call these only inside the transaction that established Repository access. */
export function contentFileReferences(db: Firestore) {
  const files = db.collection('files')
  const revisions = db.collection('fileRevisions')

  async function revision(transaction: Transaction, repositoryId: string, revisionId: string) {
    const result = (await transaction.get(revisions.doc(revisionId))).data() as Revision | undefined
    return result?.repositoryId === repositoryId ? result : undefined
  }

  return {
    revision,
    /** A pinned reference must also identify the file within this repository. */
    async pinnedRevision(
      this: void,
      transaction: Transaction,
      repositoryId: string,
      fileId: string,
      revisionId: string,
    ) {
      const result = await revision(transaction, repositoryId, revisionId)
      return result?.fileId === fileId ? result : undefined
    },
    /** Any retained file or revision prevents container deletion. */
    async hasRepositoryFiles(this: void, transaction: Transaction, repositoryId: string) {
      for (const collection of [files, revisions]) {
        const result = await transaction.get(
          collection.where('repositoryId', '==', repositoryId).limit(1),
        )
        if (!result.empty) return true
      }
      return false
    },
    async latestFilenames(this: void, transaction: Transaction, repositoryId: string) {
      const latest = await transaction.get(
        files.where('repositoryId', '==', repositoryId).select('id'),
      )
      const refs = latest.docs.map((file) => revisions.doc(file.get('id')))
      const names: Array<string> = []
      for (let offset = 0; offset < refs.length; offset += 100) {
        const docs = await transaction.getAll(...refs.slice(offset, offset + 100), {
          fieldMask: ['repositoryId', 'file.name'],
        })
        for (const doc of docs) {
          const name = doc.get('file.name')
          if (doc.get('repositoryId') === repositoryId && typeof name === 'string') names.push(name)
        }
      }
      return names
    },
  }
}
