import { cookieName, sessionValue } from '../../http-principal.server.ts'
import { readBoundedBody } from '../../../../../../../infrastructure/http/request/http-bounded-body.server.ts'

const lifetime = 5 * 24 * 60 * 60 * 1000

function cookieHeader(request: Request, value: string, age: number) {
  return (
    `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}` +
    (new URL(request.url).protocol === 'https:' ? '; Secure' : '')
  )
}

function accountHeaders(profile: { displayName: string; interfaceLocale?: string }) {
  return {
    'x-account-display-name': encodeURIComponent(profile.displayName),
    ...(profile.interfaceLocale ? { 'x-account-interface-locale': profile.interfaceLocale } : {}),
  }
}

/** Manage HTTP session cookies only for same-origin requests. */
export async function manageFirebaseSession(request: Request) {
  const headers = { 'cache-control': 'private, no-store' }
  if (request.headers.get('origin') !== new URL(request.url).origin)
    return new Response(null, { status: 403, headers })
  const load = async () =>
    (
      await import('../../../../../../../bootstrap/operations/account/identity/account-firebase-session.server.ts')
    ).session
  if (request.method === 'DELETE') {
    const scope = request.headers.get('x-session-scope')
    if (scope !== null) {
      if (scope !== 'all') return new Response(null, { status: 400, headers })
      const authorization = request.headers.get('authorization')
      const cookie = sessionValue(request)
      if (!cookie || !authorization?.startsWith('Bearer ') || authorization.length > 8199)
        return new Response(null, { status: 401, headers })
      const session = await load()
      const { verifyFirebaseSessionCookie, verifyFirebaseIdToken, revokeFirebaseSessions } = session
      const [actor, token] = await Promise.all([
        verifyFirebaseSessionCookie(cookie),
        verifyFirebaseIdToken(authorization.slice(7)),
      ])
      if (!actor || !token || !(await session.identity.mayRevokeAll(actor, token)))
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
  const phases: Array<string> = []
  let previous = started
  function checkpoint(name: string) {
    const now = performance.now()
    phases.push(name + ';dur=' + (now - previous).toFixed(1))
    previous = now
  }
  function timing(name: string) {
    const metrics = [name + ';dur=' + (performance.now() - started).toFixed(1), ...phases].join(
      ', ',
    )
    if (phases.length) console.info('iam.timing', metrics)
    return metrics
  }
  if (body?.resume !== undefined) {
    if (body.resume !== true || Object.keys(body).length !== 1)
      return new Response(null, { status: 400, headers })
    const value = sessionValue(request)
    if (!value)
      return new Response(null, {
        status: 204,
        headers: { ...headers, 'server-timing': timing('session_resume') },
      })
    const session = await load()
    checkpoint('session_load')
    const actor = await session.verifyFirebaseSessionCookie(value)
    checkpoint('firebase_verify')
    const profile = await session.identity.projection(actor)
    if (actor) checkpoint('firestore_profile')
    return new Response(null, {
      status: 204,
      headers: {
        ...headers,
        'server-timing': timing('session_resume'),
        'x-session-present': '1',
        ...(profile
          ? { 'x-session-uid': encodeURIComponent(profile.uid), ...accountHeaders(profile) }
          : {}),
      },
    })
  }
  if (typeof body?.idToken !== 'string' || body.idToken.length > 8192 || !body.idToken)
    return new Response(null, { status: 400, headers })
  const session = await load()
  checkpoint('session_load')
  const actor = await session.verifyFirebaseIdToken(body.idToken)
  checkpoint('firebase_verify')
  const profile = await session.identity.projection(actor)
  if (actor) checkpoint('firestore_profile')
  if (!profile) return new Response(null, { status: 401, headers })
  const cookie = await session.createFirebaseSessionCookie(body.idToken, lifetime)
  checkpoint('firebase_issue')
  if (!cookie) return new Response(null, { status: 401, headers })
  return new Response(null, {
    status: 204,
    headers: {
      ...headers,
      'set-cookie': cookieHeader(request, cookie, lifetime / 1000),
      'server-timing': timing('session_issue'),
      ...accountHeaders(profile),
    },
  })
}
