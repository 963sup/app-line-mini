/** @publicHttpRoute /api/repository/document-file */
import { readObject } from '../../../integrations/firebase/storage/objects.server.ts'
import { perform } from './read-documents.server.ts'

export async function downloadDocument({ subject }: { subject: string }, params: URLSearchParams) {
  const repositoryId = params.get('repositoryId')
  const documentId = params.get('documentId')
  const revisionId = params.get('revisionId')
  if (
    !repositoryId ||
    repositoryId.includes('/') ||
    !documentId ||
    !/^[a-f0-9]{64}$/.test(documentId) ||
    !revisionId
  )
    return new Response(null, { status: 400 })
  const result = await perform({ subject }, { subject, repositoryId, documentId })
  const file =
    result.status === 'ok' && result.revisions?.find((row) => row.id === revisionId)?.file
  if (!file) return new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } })
  const response = await readObject(file.path)
  return new Response(response.body, {
    headers: {
      'content-type': 'application/octet-stream',
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
      'content-disposition':
        "attachment; filename*=UTF-8''" + encodeURIComponent(file.name).replace(/'/g, '%27'),
    },
  })
}
