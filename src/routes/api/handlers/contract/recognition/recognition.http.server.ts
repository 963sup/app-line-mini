import type { ContractDocument } from '../../../../../contexts/contract/contracts/contract-document.ts'
import { privateJson } from '../../../../../infrastructure/http/response/private-json.server.ts'

export async function serveRecognition(
  request: Request,
  recognize: (image: File) => Promise<ContractDocument>,
) {
  const max = 3 * 1024 * 1024
  if (!request.body) return privateJson({ error: '請上傳文件。' }, 400)
  const reader = request.body.getReader()
  const chunks: Uint8Array<ArrayBuffer>[] = []
  let length = 0
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      length += value.byteLength
      if (length > max + 16384) {
        await reader.cancel()
        return privateJson({ error: '文件不得超過 3 MB。' }, 413)
      }
      chunks.push(new Uint8Array(value))
    }
  } finally {
    reader.releaseLock()
  }
  const body = new Response(new Blob(chunks), { headers: request.headers })
  const form = await body.formData().catch(() => null)
  const image = form?.get('document')
  if (
    !(image instanceof File) ||
    !image.size ||
    image.size > max ||
    !['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(image.type)
  )
    return privateJson({ error: '請上傳 3 MB 以下的 PDF、JPEG、PNG 或 WebP。' }, 400)
  return privateJson(await recognize(image))
}
