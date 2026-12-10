import { createHash } from 'node:crypto'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { firestoreRepositories, type RepositoryScope } from './repository.server.ts'
import type {
  FileRevision,
  FileSummary,
} from '../../../../contexts/repository/contracts/persistence.ts'
import type { ReadFiles } from '../../../../contexts/repository/contracts/persistence.ts'
import type { WriteFile } from '../../../../contexts/repository/contracts/persistence.ts'
import type { WriteEvidenceReference } from '../../../../contexts/repository/contracts/persistence.ts'

type Revision = Omit<FileRevision, 'id'> & { repositoryId: string }
type FileRecord = Omit<FileSummary, 'fileId'> & { repositoryId: string }
const key = (...parts: string[]) => createHash('sha256').update(JSON.stringify(parts)).digest('hex')

export function firestoreFiles(db: Firestore) {
  const files = db.collection('files')
  const revisions = db.collection('fileRevisions')
  const repositories = firestoreRepositories(db)
  const evidence = db.collection('issueEvidence')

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
    reader(repositoryId: string, subject: string): ReadFiles {
      return {
        list: () =>
          db.runTransaction(
            async (transaction) => {
              if (!(await repositories.readable(repositoryId, subject, transaction))) return []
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
          db.runTransaction(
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
    writer(scope: RepositoryScope): WriteFile {
      return (command) =>
        db.runTransaction(async (transaction) => {
          const repository = await repositories.scope(transaction, scope)
          if (!repository) return undefined
          const { repositoryId, subject } = scope
          const revisionId = key(repositoryId, subject, command.requestId)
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
        })
    },
    evidenceWriter(scope: RepositoryScope): WriteEvidenceReference {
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
    },
  }
}
