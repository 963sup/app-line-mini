import * as v from 'valibot'
import { readBoundedBody } from '../../../http/request/http-bounded-body.server.ts'

export type Rejection =
  | 'authentication'
  | 'quota'
  | 'rate-limit'
  | 'model-unavailable'
  | 'permission'
  | 'unavailable'

export async function rejection(response: Response): Promise<Rejection> {
  if (response.status === 401) return 'authentication'
  const bytes = await readBoundedBody(response, 16384)
  const parsed = v.safeParse(
    v.object({ error: v.object({ code: v.nullish(v.string()), type: v.optional(v.string()) }) }),
    bytes?.length ? JSON.parse(bytes.toString('utf8')) : undefined,
  )
  const reason = parsed.success ? parsed.output.error : undefined
  const code = reason?.code ?? reason?.type
  if (response.status === 429) {
    if (
      code === 'insufficient_quota' ||
      code === 'billing_hard_limit_reached' ||
      reason?.type === 'insufficient_quota'
    )
      return 'quota'
    if (code === 'rate_limit_exceeded' || reason?.type === 'rate_limit_exceeded')
      return 'rate-limit'
  }
  if (code === 'model_not_found' || code === 'model_access_denied') return 'model-unavailable'
  return response.status === 403 ? 'permission' : 'unavailable'
}

export const invalidMedia = Symbol('invalid-media')
/** 只根據供應商明確的檔案錯誤碼排除來源；未知的 400 保留給維運查核。 */
export async function mediaFailure(response: Response) {
  if (response.status === 400 || response.status === 422) {
    const body = await response.json().catch(() => null)
    if (
      [
        'invalid_image',
        'invalid_pdf',
        'invalid_image_format',
        'image_parse_error',
        'invalid_audio_format',
      ].includes(body?.error?.code)
    )
      return invalidMedia
  }
  return response.status
}
