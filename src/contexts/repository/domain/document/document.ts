export type DocumentRevision = {
  id: string
  documentId: string
  version: number
  title: string
  content: string
}

export type DocumentSummary = Omit<DocumentRevision, 'content'>

export type DocumentWrite = { requestId: string; content: string } & (
  | { action: 'create'; title: string }
  | { action: 'revise'; documentId: string; expectedVersion: number }
)

export function validDocumentContent(content: unknown): content is string {
  return typeof content === 'string' && content.trim().length > 0 && content.length <= 65536
}
