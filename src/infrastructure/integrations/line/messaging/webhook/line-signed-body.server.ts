import { readBoundedBody } from '../../../../http/request/http-bounded-body.server.ts'
import { validateSignature } from '@line/bot-sdk'

/** 先限制原始本文大小，再以相同位元組驗簽及解析事件。 */
export async function signedBody(request: Request, secret: string) {
  if (!secret) throw new Error('Missing LINE channel secret')
  const signature = request.headers.get('x-line-signature')
  if (!signature) return { error: 403 } as const
  const bytes = await readBoundedBody(request)
  if (bytes === null) return { error: 413 } as const
  if (!validateSignature(bytes, secret, signature)) return { error: 403 } as const
  try {
    return { value: JSON.parse(bytes.toString('utf8')) as unknown } as const
  } catch {
    return { error: 400 } as const
  }
}
