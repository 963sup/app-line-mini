import type { ReadDocuments } from '../ports/out/read-documents.ts'

export async function execute(documentId: string | undefined, read: ReadDocuments) {
  if (documentId === undefined) return { status: 'ok', documents: await read.list() } as const
  const revisions = await read.history(documentId)
  return revisions.length
    ? ({ status: 'ok', revisions } as const)
    : ({ status: 'not-found' } as const)
}
