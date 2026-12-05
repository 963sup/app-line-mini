import assert from 'node:assert/strict'
import test from 'node:test'
import { getAuth } from 'firebase-admin/auth'
import { mockChannelId, mockVerifyEndpoint } from '../../mocks/line/authentication/verify-mock.ts'
import { mockSubject, mockToken } from '../../mocks/config/mock-values.ts'
import { lineVerifier } from '../../src/integrations/line/authentication/verify-id-token.server.ts'
import { identityApp, identityFirestore, registerVerifiedLineIdentity, tokenForRegisteredLineUser, verifiedFirebaseUid } from '../../src/integrations/firebase/admin/identity.server.ts'
import { firebaseSessionPrincipal, manageFirebaseSession } from '../../src/integrations/firebase/admin/session.server.ts'
import { removeFirestoreProfile } from '../../src/contexts/account/adapters/out/firestore-profile.server.ts'
import { emulatorIdToken } from '../support/firebase-auth.ts'

test('LINE 驗證、Firebase 登入、跨站保護與帳號停用', async (t) => {
  const verify = lineVerifier(mockChannelId, mockVerifyEndpoint)
  assert.equal(await verify('invalid'), null)
  assert.equal((await verify(mockToken))?.subject, mockSubject)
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
  assert.equal((await manageFirebaseSession(request('POST', tokens[0].idToken, 'https://other.test'))).status, 403)
  const sessions = await Promise.all(tokens.map(token => manageFirebaseSession(request('POST', token.idToken))))
  for (const session of sessions) {
    assert.equal(session.status, 204)
    assert.match(session.headers.get('set-cookie') ?? '', /HttpOnly; SameSite=Lax; Max-Age=432000; Secure/)
  }
  const active = (session: Response) => firebaseSessionPrincipal(new Request(origin, {
    headers: { cookie: session.headers.getSetCookie()[0].split(';')[0] },
  }))
  assert.deepEqual(await Promise.all(sessions.map(active)), [uid, uid])
  assert.equal(await verifiedFirebaseUid(tokens[0].idToken), uid)
  const profile = (await identityFirestore().collection('users').doc(uid).get()).data()!
  assert.deepEqual(Object.keys(profile).sort(), ['bindingId', 'createdAt', 'displayName', 'type'])
  const cleared = await manageFirebaseSession(request('DELETE'))
  assert.equal(cleared.status, 204)
  assert.match(cleared.headers.get('set-cookie') ?? '', /Max-Age=0/)
  await getAuth(identityApp()).updateUser(uid, { disabled: true })
  assert.equal(await active(sessions[0]), undefined)
  assert.equal(await verifiedFirebaseUid(tokens[0].idToken), undefined)
  assert.equal(await tokenForRegisteredLineUser(channel, mockSubject), undefined)
})
