import { readBoundedBody } from '../../../../http/request/bounded-body.server.ts'
import {
  createFirebaseSessionCookie,
  verifyFirebaseIdToken,
  verifyFirebaseSessionCookie,
} from './identity.server.ts'

type ReadProfile = (
  uid: string,
) => Promise<{ exists: boolean; displayName?: string; interfaceLocale?: string }>

const cookieName = 'firebase_session'
const lifetime = 5 * 24 * 60 * 60 * 1000

function cookieHeader(request: Request, value: string, age: number) {
  return (
    `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}` +
    (new URL(request.url).protocol === 'https:' ? '; Secure' : '')
  )
}

export async function firebaseSessionPrincipal(request: Request, readProfile: ReadProfile) {
  const value = request.headers
    .get('cookie')
    ?.split(';')
    .map((item) => item.trim())
    .find((item) => item.startsWith(cookieName + '='))
    ?.slice(cookieName.length + 1)
  if (!value) return undefined
  const decoded = await verifyFirebaseSessionCookie(value)
  if (!decoded) return undefined
  return (await readProfile(decoded.uid)).exists ? decoded.uid : undefined
}

export async function manageFirebaseSession(request: Request, readProfile: ReadProfile) {
  const headers = { 'cache-control': 'private, no-store' }
  if (request.headers.get('origin') !== new URL(request.url).origin)
    return new Response(null, { status: 403, headers })
  if (request.method === 'DELETE')
    return new Response(null, {
      status: 204,
      headers: { ...headers, 'set-cookie': cookieHeader(request, '', 0) },
    })
  if (request.method !== 'POST') return new Response(null, { status: 405, headers })
  const bytes = await readBoundedBody(request)
  if (!bytes) return new Response(null, { status: 413, headers })
  let body
  try {
    body = JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    return new Response(null, { status: 400, headers })
  }
  if (typeof body?.idToken !== 'string' || body.idToken.length > 8192 || !body.idToken)
    return new Response(null, { status: 400, headers })
  const decoded = await verifyFirebaseIdToken(body.idToken)
  if (!decoded) return new Response(null, { status: 401, headers })
  const profile = await readProfile(decoded.uid)
  const name = profile.displayName
  if (typeof name !== 'string') return new Response(null, { status: 401, headers })
  const session = await createFirebaseSessionCookie(body.idToken, lifetime)
  if (!session) return new Response(null, { status: 401, headers })
  return new Response(null, {
    status: 204,
    headers: {
      ...headers,
      'set-cookie': cookieHeader(request, session, lifetime / 1000),
      'x-account-display-name': encodeURIComponent(name),
      ...(profile.interfaceLocale ? { 'x-account-interface-locale': profile.interfaceLocale } : {}),
    },
  })
}
