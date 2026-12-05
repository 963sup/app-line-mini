import { tokenForRegisteredLineUser } from '../integrations/firebase/admin/identity.server.ts'
import { lineVerifier } from '../integrations/line/authentication/verify-id-token.server.ts'
import { tokenInput } from '../integrations/line/authentication/token.ts'

export async function exchangeLineToken(request: Request) {
  const headers = { 'cache-control': 'private, no-store' }
  if (request.method !== 'POST' || request.headers.get('origin') !== new URL(request.url).origin)
    return Response.json({ error: 'Invalid request origin or method' }, { status: 403, headers })
  let idToken: string
  try {
    idToken = tokenInput(await request.json()).idToken
  } catch {
    return Response.json({ error: 'Invalid token request' }, { status: 400, headers })
  }
  const mock =
    typeof __FIREBASE_LOCAL__ !== 'undefined' && __FIREBASE_LOCAL__
      ? await import('../../mocks/line/authentication/verify-mock.ts')
      : undefined
  if (
    mock &&
    (new URL(request.url).hostname !== '127.0.0.1' ||
      process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9099' ||
      process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080')
  )
    return Response.json({ error: 'Invalid emulator configuration' }, { status: 403, headers })
  const channelId = mock?.mockChannelId ?? process.env.LINE_LOGIN_CHANNEL_ID?.trim()
  if (!channelId) throw new Error('缺少 LINE_LOGIN_CHANNEL_ID')
  const actor = await lineVerifier(channelId, mock?.mockVerifyEndpoint)(idToken)
  if (!actor) return Response.json({ error: 'LINE ID token verification failed' }, { status: 401, headers })
  const customToken = await tokenForRegisteredLineUser(channelId, actor.subject)
  if (!customToken) return Response.json({ error: 'No active registered account' }, { status: 403, headers })
  return Response.json({ customToken }, { headers })
}
