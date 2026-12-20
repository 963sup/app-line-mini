import { readBoundedBody } from '../../../http/request/http-bounded-body.server.ts'
import {
  createFirebaseSessionCookie,
  revokeFirebaseSessions,
  verifyFirebaseIdToken,
  verifyFirebaseSessionCookie,
} from './firebase-admin-identity.server.ts'

// The provider adapter requires only these decisions, supplied at composition.
type Verified = { uid: string }
type SessionIdentity = {
  principal: (actor: Verified | undefined) => Promise<string | undefined>
  projection: (
    actor: Verified | undefined,
  ) => Promise<{ uid: string; displayName: string; interfaceLocale?: string } | undefined>
  mayRevokeAll: (session: Verified, token: Verified) => Promise<boolean>
}

const cookieName = 'firebase_session'
const lifetime = 5 * 24 * 60 * 60 * 1000

function cookieHeader(request: Request, value: string, age: number) {
  return (
    `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}` +
    (new URL(request.url).protocol === 'https:' ? '; Secure' : '')
  )
}

function sessionValue(request: Request) {
  return request.headers
    .get('cookie')
    ?.split(';')
    .map((item) => item.trim())
    .find((item) => item.startsWith(cookieName + '='))
    ?.slice(cookieName.length + 1)
}

function accountHeaders(profile: { displayName: string; interfaceLocale?: string }) {
  return {
    'x-account-display-name': encodeURIComponent(profile.displayName),
    ...(profile.interfaceLocale ? { 'x-account-interface-locale': profile.interfaceLocale } : {}),
  }
}

export async function firebaseSessionPrincipal(request: Request, identity: SessionIdentity) {
  const value = sessionValue(request)
  if (!value) return undefined
  return identity.principal(await verifyFirebaseSessionCookie(value))
}

export async function manageFirebaseSession(request: Request, identity: SessionIdentity) {
  const headers = { 'cache-control': 'private, no-store' }
  if (request.headers.get('origin') !== new URL(request.url).origin)
    return new Response(null, { status: 403, headers })
  if (request.method === 'DELETE') {
    const scope = request.headers.get('x-session-scope')
    if (scope !== null) {
      if (scope !== 'all') return new Response(null, { status: 400, headers })
      const authorization = request.headers.get('authorization')
      const cookie = sessionValue(request)
      if (!cookie || !authorization?.startsWith('Bearer ') || authorization.length > 8199)
        return new Response(null, { status: 401, headers })
      const [actor, token] = await Promise.all([
        verifyFirebaseSessionCookie(cookie),
        verifyFirebaseIdToken(authorization.slice(7)),
      ])
      if (!actor || !token || !(await identity.mayRevokeAll(actor, token)))
        return new Response(null, { status: 401, headers })
      const started = performance.now()
      await revokeFirebaseSessions(actor.uid, Math.max(actor.auth_time, token.auth_time))
      console.info('session.revoke_all.completed')
      return new Response(null, {
        status: 204,
        headers: {
          ...headers,
          'set-cookie': cookieHeader(request, '', 0),
          'server-timing': 'session_revoke;dur=' + (performance.now() - started).toFixed(1),
        },
      })
    }
    return new Response(null, {
      status: 204,
      headers: { ...headers, 'set-cookie': cookieHeader(request, '', 0) },
    })
  }
  if (request.method !== 'POST') return new Response(null, { status: 405, headers })
  const bytes = await readBoundedBody(request)
  if (!bytes) return new Response(null, { status: 413, headers })
  let body
  try {
    body = JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    return new Response(null, { status: 400, headers })
  }
  const started = performance.now()
  if (body?.resume !== undefined) {
    if (body.resume !== true || Object.keys(body).length !== 1)
      return new Response(null, { status: 400, headers })
    const value = sessionValue(request)
    const actor = value ? await verifyFirebaseSessionCookie(value) : undefined
    const profile = await identity.projection(actor)
    return new Response(null, {
      status: 204,
      headers: {
        ...headers,
        'server-timing': 'session_resume;dur=' + (performance.now() - started).toFixed(1),
        ...(value ? { 'x-session-present': '1' } : {}),
        ...(profile
          ? { 'x-session-uid': encodeURIComponent(profile.uid), ...accountHeaders(profile) }
          : {}),
      },
    })
  }
  if (typeof body?.idToken !== 'string' || body.idToken.length > 8192 || !body.idToken)
    return new Response(null, { status: 400, headers })
  const profile = await identity.projection(await verifyFirebaseIdToken(body.idToken))
  if (!profile) return new Response(null, { status: 401, headers })
  const session = await createFirebaseSessionCookie(body.idToken, lifetime)
  if (!session) return new Response(null, { status: 401, headers })
  return new Response(null, {
    status: 204,
    headers: {
      ...headers,
      'set-cookie': cookieHeader(request, session, lifetime / 1000),
      'server-timing': 'session_issue;dur=' + (performance.now() - started).toFixed(1),
      ...accountHeaders(profile),
    },
  })
}
