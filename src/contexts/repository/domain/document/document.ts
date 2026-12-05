export type DocumentFile = { path: string; name: string; size: number; sha256: string }
export const maxDocumentBytes = 4 * 1024 * 1024

export type DocumentRevision = {
  id: string
  documentId: string
  version: number
  title: string
  file?: DocumentFile
  content?: string
}

export type DocumentSummary = Omit<DocumentRevision, 'content' | 'file'>

export type DocumentWrite = { requestId: string; file: DocumentFile } & (
  | { action: 'create'; title: string }
  | { action: 'revise'; documentId: string; expectedVersion: number }
)
