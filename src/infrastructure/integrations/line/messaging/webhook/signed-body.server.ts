import { validateSignature } from '@line/bot-sdk'

export async function signedBody(request: Request, secret: string) {
  if (!secret) throw new Error('Missing LINE channel secret')
  const signature = request.headers.get('x-line-signature')
  if (!signature) return { error: 403 } as const
  const bytes = Buffer.from(await request.arrayBuffer())
  if (!validateSignature(bytes, secret, signature)) return { error: 403 } as const
  try {
    return { value: JSON.parse(bytes.toString('utf8')) as unknown } as const
  } catch {
    return { error: 400 } as const
  }
}
