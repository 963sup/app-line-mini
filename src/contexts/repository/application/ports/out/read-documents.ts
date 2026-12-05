import type { DocumentRevision, DocumentSummary } from '../../../domain/document/document.ts'

export type ReadDocuments = {
  list: () => Promise<DocumentSummary[]>
  history: (documentId: string) => Promise<DocumentRevision[]>
}
