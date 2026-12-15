import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type { FileRevision } from '../../../../contexts/content/contracts/persistence.ts'

type Revision = Omit<FileRevision, 'id'> & { repositoryId: string }

/** Readers call these only inside the transaction that established Repository access. */
export function contentFileReferences(db: Firestore) {
  const files = db.collection('files')
  const revisions = db.collection('fileRevisions')

  return {
    async revision(this: void, transaction: Transaction, repositoryId: string, revisionId: string) {
      const result = (await transaction.get(revisions.doc(revisionId))).data() as
        | Revision
        | undefined
      return result?.repositoryId === repositoryId ? result : undefined
    },
    /** Any retained Content fact prevents container deletion, including withdrawn/old-generation announcements. */
    async hasRepositoryContent(this: void, transaction: Transaction, repositoryId: string) {
      for (const collection of [files, revisions, db.collection('contentAnnouncements')]) {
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
