import {
  uidForRegisteredLineUser,
  verifiedFirebaseUid,
} from '../integrations/firebase/admin/identity.server.ts'
import { firebaseSessionPrincipal } from '../integrations/firebase/admin/session.server.ts'

export type Principal = { subject: string }

export async function withPrincipal<I, R>(
  request: Request,
  input: I,
  perform: (actor: Principal, fields: I) => R,
): Promise<Awaited<R> | { status: 'unauthenticated' | 'forbidden' }> {
  const authorization = request.headers.get('authorization')
  const cookie = request.headers.get('cookie')
  if (authorization === null && !cookie) return { status: 'unauthenticated' }
  if (request.method !== 'GET' && request.headers.get('origin') !== new URL(request.url).origin)
    return { status: 'forbidden' }
  const subject =
    authorization === null
      ? await firebaseSessionPrincipal(request)
      : authorization.startsWith('Bearer ')
        ? await verifiedFirebaseUid(authorization.slice(7))
        : undefined
  return subject ? await perform({ subject }, input) : { status: 'unauthenticated' }
}

// LINE events reach this adapter only after platform signature verification.
export async function principalForLineAccount(accountId: string): Promise<Principal | undefined> {
  if (!/^U[0-9a-f]{32}$/i.test(accountId)) return undefined
  const local = typeof __LINE_LOCAL_MOCK__ !== 'undefined' && __LINE_LOCAL_MOCK__
  const channelId = local
    ? (await import('../../mocks/line/authentication/verify-mock.ts')).mockChannelId
    : process.env.LINE_LOGIN_CHANNEL_ID?.trim()
  if (!channelId) throw new Error('缺少 LINE_LOGIN_CHANNEL_ID')
  const subject = await uidForRegisteredLineUser(channelId, accountId)
  return subject ? { subject } : undefined
}
