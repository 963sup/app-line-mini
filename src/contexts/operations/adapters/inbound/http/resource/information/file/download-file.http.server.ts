/** @publicHttpRoute /api/repository/files/download */
import { withPrincipal } from '../../../../../../../../bootstrap/bootstrap-public.server.ts'
import { readStoredFile } from '../../../../../../../../bootstrap/operations/content/content-public.server.ts'

async function downloadFile(
  { subject }: { subject: string },
  params: URLSearchParams,
  signal: AbortSignal,
) {
  const repositoryId = params.get('repositoryId')
  const fileId = params.get('fileId')
  const revisionId = params.get('revisionId')
  if (
    !repositoryId ||
    repositoryId.includes('/') ||
    !fileId ||
    !/^[a-f0-9]{64}$/.test(fileId) ||
    !revisionId
  )
    return new Response(null, { status: 400 })
  const file = await readStoredFile(subject, { repositoryId, fileId, revisionId }, signal)
  if (!file) return new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } })
  return new Response(file.body, {
    headers: {
      'content-type': 'application/octet-stream',
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
      'content-disposition':
        "attachment; filename*=UTF-8''" + encodeURIComponent(file.name).replace(/'/g, '%27'),
    },
  })
}

export async function GET({ request }: { request: Request }) {
  const result = await withPrincipal(request, new URL(request.url).searchParams, (actor, params) =>
    downloadFile(actor, params, request.signal),
  )
  return result instanceof Response
    ? result
    : new Response(null, {
        status: result.status === 'unauthenticated' ? 401 : 403,
        headers: { 'cache-control': 'no-store' },
      })
}
