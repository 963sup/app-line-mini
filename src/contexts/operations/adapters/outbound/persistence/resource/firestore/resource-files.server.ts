import {
  filePublication,
  fileRevisionVersion,
  nextFileTitle,
} from '../../../../../contracts/resource-persistence.api.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import type {
  FileSummary,
  ReadFiles,
  WriteFile,
} from '../../../../../contracts/resource-persistence.api.ts'

import { pinnedRevision, readFileRevision } from './resource-file-references.server.ts'
import type { Revision } from './resource-file-references.server.ts'

import type { RepositoryAccessTarget as RepositoryScope } from '../../../../../../collaboration/contracts/repository-public.api.ts'

/** Source authorization is injected; Resource.Information owns the file and revision documents. */
type ContentRepositoryAccess = (db: Firestore) => {
  readable: (id: string, subject: string, tx: Transaction) => Promise<unknown>
  scope: (tx: Transaction, scope: RepositoryScope) => Promise<{ archived: boolean } | undefined>
}

type FileRecord = Omit<FileSummary, 'fileId'> & { repositoryId: string }

export function firestoreFiles(firestoreRepositories: ContentRepositoryAccess, db: Firestore) {
  const files = db.collection('files')
  const revisions = db.collection('fileRevisions')
  const repositories = firestoreRepositories(db)

  return {
    /** Resolve just the pinned revision under the same read snapshot as repository access. */
    storedFile(repositoryId: string, subject: string, fileId: string, revisionId: string) {
      return runFirestoreTransaction(
        db,
        async (transaction, atomic) => {
          if (!(await repositories.readable(repositoryId, subject, transaction))) return
          return (await pinnedRevision(atomic, repositoryId, fileId, revisionId))?.file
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
              return records.docs.map((doc) => {
                const { id, title, version } = doc.data() as FileRecord
                return { id, title, version, fileId: doc.id }
              })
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
    writer(scope: RepositoryScope, attempt?: TransactionScope): WriteFile {
      return (command) => {
        const commit = async (transaction: Transaction, atomic: TransactionScope) => {
          const repository = await repositories.scope(transaction, scope)
          if (!repository) return undefined
          const { repositoryId, subject } = scope
          const revisionId = stableTupleKey([repositoryId, subject, command.requestId])
          const fileId = command.action === 'create' ? revisionId : command.fileId
          const version = fileRevisionVersion(command)
          if (version === undefined) return undefined
          const receipt = { fileId, revisionId, version }
          // The request key belongs to the actor and repository, across all files.
          const previous = await readFileRevision(atomic, repositoryId, revisionId)
          const decision = filePublication(previous, command, version, repository.archived)
          if (decision.action === 'conflict') return undefined
          if (decision.action === 'replay') return { ...receipt, path: decision.path }
          const doc = files.doc(fileId)
          const latest = (await transaction.get(doc)).data() as FileRecord | undefined
          const title = nextFileTitle(command, repositoryId, latest)
          if (title === undefined) return undefined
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
        if (!attempt) return runFirestoreTransaction(db, commit)
        const handles = firestoreTransaction(attempt)
        if (handles.db !== db) throw Error('交易範圍與資料庫不一致')
        return commit(handles.transaction, attempt)
      }
    },
  }
}
