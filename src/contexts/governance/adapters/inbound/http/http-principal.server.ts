import type { Principal } from '../../../../../core/identity/identity-principal.core.ts'

interface RequestIdentity {
  firebaseSessionPrincipal: (request: Request) => Promise<string | undefined>
  verifiedFirebaseUid: (idToken: string) => Promise<string | undefined>
}

// Keep only an in-flight verifier result. Never share operation decisions or cache settled claims.
const pending = new WeakMap<
  Request,
  {
    identity: RequestIdentity
    authorization: string | null
    cookie: string | null
    proof: Promise<string | undefined>
  }
>()

async function resolveSubject(
  identity: RequestIdentity,
  request: Request,
  authorization: string | null,
  cookie: string | null,
) {
  const prior = pending.get(request)
  if (
    prior &&
    prior.identity === identity &&
    prior.authorization === authorization &&
    prior.cookie === cookie
  )
    return prior.proof
  if (authorization !== null && !authorization.startsWith('Bearer ')) return
  const proof =
    authorization === null
      ? identity.firebaseSessionPrincipal(request)
      : identity.verifiedFirebaseUid(authorization.slice(7))
  const entry = { identity, authorization, cookie, proof }
  pending.set(request, entry)
  try {
    return await proof
  } finally {
    if (pending.get(request) === entry) pending.delete(request)
  }
}

export async function authenticateRequest<TInput, TResult>(
  identity: RequestIdentity,
  request: Request,
  input: TInput,
  perform: (actor: Principal, fields: TInput) => TResult,
): Promise<Awaited<TResult> | { status: 'unauthenticated' | 'forbidden' }> {
  const authorization = request.headers.get('authorization')
  const cookie = request.headers.get('cookie')
  if (authorization === null && !cookie) return { status: 'unauthenticated' }
  if (request.method !== 'GET' && request.headers.get('origin') !== new URL(request.url).origin)
    return { status: 'forbidden' }
  const subject = await resolveSubject(identity, request, authorization, cookie)
  return subject ? await perform({ subject }, input) : { status: 'unauthenticated' }
}

/** Shared session cookie name for issuance, resumption and principal lookup. */
export const cookieName = 'firebase_session'

/** Read only the credential associated with this request. */
export function sessionValue(request: Request) {
  return request.headers
    .get('cookie')
    ?.split(';')
    .map((item) => item.trim())
    .find((item) => item.startsWith(cookieName + '='))
    ?.slice(cookieName.length + 1)
}
