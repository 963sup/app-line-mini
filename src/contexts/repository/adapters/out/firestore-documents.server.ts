import { createHash } from 'node:crypto'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { firestoreRepositories, type RepositoryScope } from './firestore-repository.server.ts'
import type { DocumentRevision, DocumentSummary } from '../../domain/document/document.ts'
import type { ReadDocuments } from '../../application/ports/out/read-documents.ts'
import type { WriteDocument } from '../../application/ports/out/write-document.ts'
import type { WriteEvidenceReference } from '../../application/ports/out/manage-issue-evidence.ts'

type Revision = Omit<DocumentRevision, 'id'> & { repositoryId: string }
type Document = Omit<DocumentSummary, 'documentId'> & { repositoryId: string }
const key = (...parts: string[]) => createHash('sha256').update(JSON.stringify(parts)).digest('hex')

export function firestoreDocuments(db: Firestore) {
  const documents = db.collection('documents')
  const revisions = db.collection('documentRevisions')
  const repositories = firestoreRepositories(db)
  const evidence = db.collection('issueEvidence')

  async function revision(
    transaction: Transaction,
    repositoryId: string,
    documentId: string,
    revisionId: string,
  ) {
    const result = (await transaction.get(revisions.doc(revisionId))).data() as Revision | undefined
    return result?.repositoryId === repositoryId && result.documentId === documentId
      ? result
      : undefined
  }

  return {
    revision,
    reader(repositoryId: string, subject: string): ReadDocuments {
      return {
        list: () =>
          db.runTransaction(
            async (transaction) => {
              if (!(await repositories.readable(repositoryId, subject, transaction))) return []
              const records = await transaction.get(
                documents.where('repositoryId', '==', repositoryId),
              )
              return records.docs
                .map((doc) => {
                  const { id, title, version } = doc.data() as Document
                  return { id, title, version, documentId: doc.id }
                })
                .sort(
                  (a, b) =>
                    a.title.localeCompare(b.title) || a.documentId.localeCompare(b.documentId),
                )
            },
            { readOnly: true },
          ),
        history: (documentId) =>
          db.runTransaction(
            async (transaction) => {
              if (!(await repositories.readable(repositoryId, subject, transaction))) return []
              const records = await transaction.get(revisions.where('documentId', '==', documentId))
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
    writer(scope: RepositoryScope): WriteDocument {
      return (command) =>
        db.runTransaction(async (transaction) => {
          const repository = await repositories.scope(transaction, scope)
          if (!repository) return undefined
          const { repositoryId, subject } = scope
          const revisionId = key(repositoryId, subject, command.requestId)
          const documentId = command.action === 'create' ? revisionId : command.documentId
          const version = command.action === 'create' ? 1 : command.expectedVersion + 1
          const receipt = { documentId, revisionId, version }
          const previous = await revision(transaction, repositoryId, documentId, revisionId)
          if (previous)
            return previous.version === version &&
              previous.file?.sha256 === command.file.sha256 &&
              previous.file.name === command.file.name &&
              (command.action !== 'create' || previous.title === command.title)
              ? { ...receipt, path: previous.file.path }
              : undefined
          if (repository.archived) return undefined
          const doc = documents.doc(documentId)
          const latest = (await transaction.get(doc)).data() as Document | undefined
          if (
            command.action === 'create'
              ? Boolean(latest)
              : latest?.repositoryId !== repositoryId || latest.version !== command.expectedVersion
          )
            return undefined
          const title = command.action === 'create' ? command.title : latest!.title
          transaction.create(revisions.doc(revisionId), {
            repositoryId,
            documentId,
            version,
            title,
            file: command.file,
          } satisfies Revision)
          transaction.set(doc, { repositoryId, id: revisionId, version, title } satisfies Document)
          return { ...receipt, path: command.file.path }
        })
    },
    evidenceWriter(scope: RepositoryScope): WriteEvidenceReference {
      return (command) =>
        db.runTransaction(async (transaction) => {
          const { issueId, documentId, revisionId, action } = command
          const { repositoryId } = scope
          const repository = await repositories.scope(transaction, scope)
          if (!repository || repository.archived) return false
          const issue = await transaction.get(db.collection('issues').doc(issueId))
          if (
            issue.get('repositoryId') !== repositoryId ||
            !(await revision(transaction, repositoryId, documentId, revisionId))
          )
            return false
          const reference = evidence.doc(key(issueId, revisionId))
          if (action === 'link')
            transaction.set(reference, { repositoryId, issueId, documentId, revisionId })
          else {
            if (!(await transaction.get(reference)).exists) return false
            transaction.delete(reference)
          }
          return true
        })
    },
  }
}
