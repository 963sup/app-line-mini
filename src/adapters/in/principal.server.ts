import type { Principal } from '../../core/identity/principal.ts'
import type { LineIdentity } from '../../contexts/iam/contracts/index.ts'

export async function authenticateRequest<TInput, TResult>(
  lineIdentity: Pick<LineIdentity, 'firebaseSessionPrincipal' | 'verifiedFirebaseUid'>,
  request: Request,
  input: TInput,
  perform: (actor: Principal, fields: TInput) => TResult,
): Promise<Awaited<TResult> | { status: 'unauthenticated' | 'forbidden' }> {
  const authorization = request.headers.get('authorization')
  const cookie = request.headers.get('cookie')
  if (authorization === null && !cookie) return { status: 'unauthenticated' }
  if (request.method !== 'GET' && request.headers.get('origin') !== new URL(request.url).origin)
    return { status: 'forbidden' }
  const subject =
    authorization === null
      ? await lineIdentity.firebaseSessionPrincipal(request)
      : authorization.startsWith('Bearer ')
        ? await lineIdentity.verifiedFirebaseUid(authorization.slice(7))
        : undefined
  return subject ? await perform({ subject }, input) : { status: 'unauthenticated' }
}

// LINE events reach this adapter only after platform signature verification.
export async function authenticateLineAccount(
  accountId: string,
  loginChannelId: () => string,
  lineIdentity: Pick<LineIdentity, 'uidForRegisteredLineUser'>,
): Promise<Principal | undefined> {
  if (!/^U[0-9a-f]{32}$/i.test(accountId)) return undefined
  const channelId = loginChannelId()
  const subject = await lineIdentity.uidForRegisteredLineUser(channelId, accountId)
  return subject ? { subject } : undefined
}
