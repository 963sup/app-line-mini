import type { DocumentWrite } from '../../../domain/document/document.ts'

export type WriteDocument = (
  command: DocumentWrite,
) => Promise<{ documentId: string; revisionId: string; version: number } | undefined>
