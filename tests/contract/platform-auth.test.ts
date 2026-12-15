import assert from 'node:assert/strict'
import test from 'node:test'
import { getAuth } from 'firebase-admin/auth'
import { startPlatform } from '../../mocks/line/simulator/line-api-simulator.ts'
import { mockChannelId, mockSubject, mockToken } from '../../mocks/config/mock-values.ts'
import { lineVerifier } from '../../src/infrastructure/integrations/line/authentication/verify-id-token.server.ts'
import { adminApp } from '../../src/infrastructure/integrations/firebase-admin/app.server.ts'
import { adminFirestore } from '../../src/infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { lineIdentity } from '../../src/bootstrap/operations/account/line-identity.server.ts'
import {
  firebaseSessionPrincipal,
  manageFirebaseSession,
} from '../../src/bootstrap/operations/account/identity/firebase-session.server.ts'
import { removeFirestoreProfile } from '../../src/bootstrap/operations/account/identity-deletion.server.ts'
import { emulatorIdToken } from '../support/firebase-auth.ts'

const { registerVerifiedLineIdentity, tokenForRegisteredLineUser, verifiedFirebaseUid } =
  lineIdentity

void test('LINE 驗證、Firebase 登入、跨站保護與帳號停用', async (t) => {
  const fixture = await startPlatform()
  const previous = process.env.LINE_MOCK_PLATFORM_URL
  process.env.LINE_MOCK_PLATFORM_URL = fixture.baseURL
  try {
    const verify = lineVerifier(mockChannelId)
    assert.equal(await verify('invalid'), null)
    assert.equal((await verify(mockToken))?.subject, mockSubject)
  } finally {
    if (previous === undefined) delete process.env.LINE_MOCK_PLATFORM_URL
    else process.env.LINE_MOCK_PLATFORM_URL = previous
    await fixture.close()
  }
  const channel = 'firebase-contract'
  assert.equal(await tokenForRegisteredLineUser(channel, mockSubject), undefined)
  const uid = await registerVerifiedLineIdentity(channel, mockSubject)
  t.after(() => removeFirestoreProfile(uid))
  assert.notEqual(uid, mockSubject)
  const [first, second] = await Promise.all([
    tokenForRegisteredLineUser(channel, mockSubject),
    tokenForRegisteredLineUser(channel, mockSubject),
  ])
  assert.ok(first && second)
  const tokens = await Promise.all([emulatorIdToken(first), emulatorIdToken(second)])
  const origin = 'https://fixture.test'
  function request(method: string, idToken?: string, caller = origin) {
    return new Request(origin + '/api/firebase-session', {
      method,
      headers: { origin: caller, 'content-type': 'application/json' },
      ...(idToken && { body: JSON.stringify({ idToken }) }),
    })
  }
  assert.equal((await manageFirebaseSession(request('POST', 'invalid'))).status, 401)
  assert.equal(
    (await manageFirebaseSession(request('POST', tokens[0].idToken, 'https://other.test'))).status,
    403,
  )
  const sessions = await Promise.all(
    tokens.map((token) => manageFirebaseSession(request('POST', token.idToken))),
  )
  for (const session of sessions) {
    assert.equal(session.status, 204)
    assert.match(
      session.headers.get('set-cookie') ?? '',
      /HttpOnly; SameSite=Lax; Max-Age=432000; Secure/,
    )
  }
  const active = (session: Response) =>
    firebaseSessionPrincipal(
      new Request(origin, {
        headers: { cookie: session.headers.getSetCookie()[0].split(';')[0] },
      }),
    )
  assert.deepEqual(await Promise.all(sessions.map(active)), [uid, uid])
  assert.equal(await verifiedFirebaseUid(tokens[0].idToken), uid)
  const profile = (await adminFirestore().collection('users').doc(uid).get()).data()!
  assert.deepEqual(Object.keys(profile).sort(), ['bindingId', 'createdAt', 'displayName', 'type'])
  const cleared = await manageFirebaseSession(request('DELETE'))
  assert.equal(cleared.status, 204)
  assert.match(cleared.headers.get('set-cookie') ?? '', /Max-Age=0/)
  await getAuth(adminApp()).updateUser(uid, { disabled: true })
  assert.equal(await active(sessions[0]), undefined)
  assert.equal(await verifiedFirebaseUid(tokens[0].idToken), undefined)
  assert.equal(await tokenForRegisteredLineUser(channel, mockSubject), undefined)
})
