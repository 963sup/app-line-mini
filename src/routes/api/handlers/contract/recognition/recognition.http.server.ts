import { readBoundedBody } from '../../../../../infrastructure/http/request/bounded-body.server.ts'
import type { ContractDocument } from '../../../../../contexts/contract/contracts/contract-document.ts'
import { privateJson } from '../../../../../infrastructure/http/response/private-json.server.ts'

export async function serveRecognition(
  request: Request,
  recognize: (image: File, signal: AbortSignal) => Promise<ContractDocument>,
) {
  const max = 3 * 1024 * 1024
  if (!request.body) return privateJson({ error: '請上傳文件。' }, 400)
  const bytes = await readBoundedBody(request, max + 16384)
  if (!bytes) return privateJson({ error: '文件不得超過 3 MB。' }, 413)
  const body = new Response(bytes, { headers: request.headers })
  const form = await body.formData().catch(() => null)
  const image = form?.get('document')
  if (
    !(image instanceof File) ||
    !image.size ||
    image.size > max ||
    !['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(image.type)
  )
    return privateJson({ error: '請上傳 3 MB 以下的 PDF、JPEG、PNG 或 WebP。' }, 400)
  return privateJson(await recognize(image, request.signal))
}
