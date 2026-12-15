import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../integrations/firebase-admin/firestore/unit-of-work.server.ts'
type RepositoryScope = {
  repositoryId: string
  ownerId: string
  ownerVersion: number | null
  ownerGeneration?: number
  subject: string
}
/** Source authorization is injected; Content owns the file and revision documents. */
type ContentRepositoryAccess = (db: Firestore) => {
  readable(id: string, subject: string, tx: Transaction): Promise<unknown>
  scope(tx: Transaction, scope: RepositoryScope): Promise<{ archived: boolean } | undefined>
}

import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  FileRevision,
  FileSummary,
} from '../../../../contexts/content/contracts/persistence.ts'
import type { ReadFiles } from '../../../../contexts/content/contracts/persistence.ts'
import type { WriteFile } from '../../../../contexts/content/contracts/persistence.ts'

type Revision = Omit<FileRevision, 'id'> & { repositoryId: string }
type FileRecord = Omit<FileSummary, 'fileId'> & { repositoryId: string }

export function firestoreFiles(firestoreRepositories: ContentRepositoryAccess, db: Firestore) {
  const files = db.collection('files')
  const revisions = db.collection('fileRevisions')
  const repositories = firestoreRepositories(db)

  async function revision(
    transaction: Transaction,
    repositoryId: string,
    fileId: string,
    revisionId: string,
  ) {
    const result = (await transaction.get(revisions.doc(revisionId))).data() as Revision | undefined
    return result?.repositoryId === repositoryId && result.fileId === fileId ? result : undefined
  }

  return {
    revision,
    /** Resolve just the pinned revision under the same read snapshot as repository access. */
    storedFile(repositoryId: string, subject: string, fileId: string, revisionId: string) {
      return runFirestoreTransaction(
        db,
        async (transaction) => {
          if (!(await repositories.readable(repositoryId, subject, transaction))) return
          return (await revision(transaction, repositoryId, fileId, revisionId))?.file
        },
        { readOnly: true },
      )
    },
    reader(repositoryId: string, subject: string): ReadFiles {
      return {
        list: () =>
          runFirestoreTransaction(
            db,
            async (transaction) => {
              if (!(await repositories.readable(repositoryId, subject, transaction))) return
              const records = await transaction.get(files.where('repositoryId', '==', repositoryId))
              return records.docs
                .map((doc) => {
                  const { id, title, version } = doc.data() as FileRecord
                  return { id, title, version, fileId: doc.id }
                })
                .sort((a, b) => a.title.localeCompare(b.title) || a.fileId.localeCompare(b.fileId))
            },
            { readOnly: true },
          ),
        history: (fileId) =>
          runFirestoreTransaction(
            db,
            async (transaction) => {
              if (!(await repositories.readable(repositoryId, subject, transaction))) return []
              const records = await transaction.get(revisions.where('fileId', '==', fileId))
              return records.docs
                .flatMap((doc) => {
                  const { repositoryId: owner, ...item } = doc.data() as Revision
                  return owner === repositoryId ? [{ id: doc.id, ...item }] : []
                })
                .sort((a, b) => b.version - a.version)
            },
            { readOnly: true },
          ),
      }
    },
    // An imported file and its source authorization can share the caller's transaction.
    writer(scope: RepositoryScope, tx?: Transaction): WriteFile {
      return (command) => {
        const commit = async (transaction: Transaction) => {
          const repository = await repositories.scope(transaction, scope)
          if (!repository) return undefined
          const { repositoryId, subject } = scope
          const revisionId = stableTupleKey([repositoryId, subject, command.requestId])
          const fileId = command.action === 'create' ? revisionId : command.fileId
          const version = command.action === 'create' ? 1 : command.expectedVersion + 1
          const receipt = { fileId, revisionId, version }
          const previous = await revision(transaction, repositoryId, fileId, revisionId)
          if (previous)
            return previous.version === version &&
              previous.file?.sha256 === command.file.sha256 &&
              previous.file.name === command.file.name &&
              (command.action !== 'create' || previous.title === command.title)
              ? { ...receipt, path: previous.file.path }
              : undefined
          if (repository.archived) return undefined
          const doc = files.doc(fileId)
          const latest = (await transaction.get(doc)).data() as FileRecord | undefined
          if (
            command.action === 'create'
              ? Boolean(latest)
              : latest?.repositoryId !== repositoryId || latest.version !== command.expectedVersion
          )
            return undefined
          const title = command.action === 'create' ? command.title : latest!.title
          transaction.create(revisions.doc(revisionId), {
            repositoryId,
            fileId,
            version,
            title,
            file: command.file,
          } satisfies Revision)
          transaction.set(doc, {
            repositoryId,
            id: revisionId,
            version,
            title,
          } satisfies FileRecord)
          return { ...receipt, path: command.file.path }
        }
        return tx ? commit(tx) : runFirestoreTransaction(db, commit)
      }
    },
  }
}
