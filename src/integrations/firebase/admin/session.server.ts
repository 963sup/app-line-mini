import { getAuth } from 'firebase-admin/auth'
import { identityApp, identityFirestore, rejectedFirebaseCredential } from './identity.server.ts'

const cookieName = 'firebase_session'
const lifetime = 5 * 24 * 60 * 60 * 1000

function cookieHeader(request: Request, value: string, age: number) {
  return (
    `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}` +
    (new URL(request.url).protocol === 'https:' ? '; Secure' : '')
  )
}

export async function firebaseSessionPrincipal(request: Request) {
  const value = request.headers
    .get('cookie')
    ?.split(';')
    .map((item) => item.trim())
    .find((item) => item.startsWith(cookieName + '='))
    ?.slice(cookieName.length + 1)
  if (!value) return undefined
  const auth = getAuth(identityApp())
  const decoded = await auth.verifySessionCookie(value, true).catch(error => {
    if (rejectedFirebaseCredential(error)) return undefined
    throw error
  })
  if (!decoded) return undefined
  return (await identityFirestore().collection('users').doc(decoded.uid).get()).exists ? decoded.uid : undefined
}

export function hasFirebaseSession(request: Request) {
  return (
    request.headers
      .get('cookie')
      ?.split(';')
      .some((item) => item.trim().startsWith(cookieName + '=')) ?? false
  )
}

export async function manageFirebaseSession(request: Request) {
  const headers = { 'cache-control': 'private, no-store' }
  if (request.headers.get('origin') !== new URL(request.url).origin)
    return new Response(null, { status: 403, headers })
  if (request.method === 'DELETE')
    return new Response(null, {
      status: 204,
      headers: { ...headers, 'set-cookie': cookieHeader(request, '', 0) },
    })
  if (request.method !== 'POST') return new Response(null, { status: 405, headers })
  const body = await request.json().catch(() => null)
  if (typeof body?.idToken !== 'string' || body.idToken.length > 8192 || !body.idToken)
    return new Response(null, { status: 400, headers })
  const auth = getAuth(identityApp())
  const decoded = await auth.verifyIdToken(body.idToken, true).catch(error => {
    if (rejectedFirebaseCredential(error)) return undefined
    throw error
  })
  if (!decoded) return new Response(null, { status: 401, headers })
  const name = (await identityFirestore().collection('users').doc(decoded.uid).get()).get('displayName')
  if (typeof name !== 'string') return new Response(null, { status: 401, headers })
  const session = await auth.createSessionCookie(body.idToken, { expiresIn: lifetime }).catch(error => {
    if (rejectedFirebaseCredential(error)) return undefined
    throw error
  })
  if (!session) return new Response(null, { status: 401, headers })
  return new Response(null, {
    status: 204,
    headers: {
      ...headers,
      'set-cookie': cookieHeader(request, session, lifetime / 1000),
      'x-account-display-name': encodeURIComponent(name),
    },
  })
}
