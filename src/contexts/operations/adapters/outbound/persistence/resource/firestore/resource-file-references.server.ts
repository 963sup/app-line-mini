import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import { matchesFileRevision } from '../../../../../contracts/resource-persistence.api.ts'
import type { FileRevision } from '../../../../../contracts/resource-persistence.api.ts'

/** Resolve immutable evidence in the same snapshot as the caller's source authorization. */
export async function contentFileRevisionExists(
  scope: TransactionScope,
  repositoryId: string,
  fileId: string,
  revisionId: string,
): Promise<boolean> {
  return Boolean(await pinnedRevision(scope, repositoryId, fileId, revisionId))
}

/** Revision documents take their ID from the Firestore key. */
export type Revision = Omit<FileRevision, 'id'> & { repositoryId: string }

/** The caller authorizes repository access in this same snapshot. */
export async function readFileRevision(
  scope: TransactionScope,
  repositoryId: string,
  revisionId: string,
  pin?: { fileId: string },
) {
  const { db, transaction } = firestoreTransaction(scope)
  // A revision key names a root-collection document, never a relative provider path.
  if (typeof revisionId !== 'string' || revisionId.length === 0 || revisionId.includes('/'))
    return undefined
  const result = (await transaction.get(db.collection('fileRevisions').doc(revisionId))).data() as
    | Revision
    | undefined
  return matchesFileRevision(repositoryId, revisionId, result, pin) ? result : undefined
}

/** A pinned reference must also identify the file within this repository. */
export async function pinnedRevision(
  scope: TransactionScope,
  repositoryId: string,
  fileId: string,
  revisionId: string,
) {
  return readFileRevision(scope, repositoryId, revisionId, { fileId })
}

/** Any retained file or revision prevents container deletion. */
export async function hasRepositoryFiles(scope: TransactionScope, repositoryId: string) {
  const { db, transaction } = firestoreTransaction(scope)
  for (const collection of [db.collection('files'), db.collection('fileRevisions')]) {
    const result = await transaction.get(
      collection.where('repositoryId', '==', repositoryId).limit(1),
    )
    if (!result.empty) return true
  }
  return false
}

/** Read authorized repository filenames inside the star list snapshot. */
export async function latestFilenames(scope: TransactionScope, repositoryId: string) {
  const { db, transaction } = firestoreTransaction(scope)
  const files = db.collection('files')
  const revisions = db.collection('fileRevisions')
  const latest = await transaction.get(files.where('repositoryId', '==', repositoryId).select('id'))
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
}
