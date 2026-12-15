import { isLoopbackEmulator } from '../../src/infrastructure/integrations/firebase/emulators/address.ts'
import assert from 'node:assert/strict'

export async function emulatorIdToken(customToken: string) {
  const host = process.env.FIREBASE_AUTH_EMULATOR_HOST
  assert.ok(isLoopbackEmulator(host), '登入測試需要 Auth Emulator')
  const response = await fetch(
    'http://' +
      host +
      '/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=demo-local-key',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: customToken, returnSecureToken: true }),
    },
  )
  assert.ok(response.ok, 'Auth Emulator 拒絕登入')
  const { idToken } = (await response.json()) as { idToken?: unknown }
  assert.ok(typeof idToken === 'string', 'Auth Emulator 未回傳 ID token')
  const payload = JSON.parse(Buffer.from(idToken.split('.')[1], 'base64url').toString()) as {
    sub?: unknown
  }
  assert.ok(typeof payload.sub === 'string' && payload.sub)
  return { idToken, uid: payload.sub }
}
