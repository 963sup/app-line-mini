import { personalAccount } from '../../src/contexts/account/adapters/out/personal-account.server.ts'
import { firestoreOwnership } from '../../src/contexts/account/adapters/out/firestore-ownership.server.ts'
import { ownershipServices } from '../../src/contexts/account/application/services/ownership.ts'
import { mayManageOwners } from '../../src/contexts/iam/composition/account-access.server.ts'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import { getFirestore } from 'firebase-admin/firestore'
import {
  identityApp,
  registerVerifiedLineIdentity,
  tokenForRegisteredLineUser,
  uidForRegisteredLineUser,
} from '../../src/integrations/firebase/admin/identity.server.ts'
import { getAuth } from 'firebase-admin/auth'
import { principalForLineAccount, withPrincipal } from '../../src/composition/auth.server.ts'
import { manageFirebaseSession } from '../../src/integrations/firebase/admin/session.server.ts'

function fixtureLineSubject() {
  return 'U' + randomUUID().replaceAll('-', '')
}

async function removeFixtureProfile(firestore: ReturnType<typeof getFirestore>, uid: string) {
  const profile = firestore.collection('users').doc(uid)
  const bindingId = (await profile.get()).get('bindingId')
  const batch = firestore.batch().delete(profile)
  if (typeof bindingId === 'string')
    batch.delete(firestore.collection('lineIdentities').doc(bindingId))
  await batch.commit()
}

test('LINE 註冊併發與重送只建立一個 Firebase UID', async () => {
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8080')
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:9099')
  const channel = 'fixture-channel'
  const previousChannel = process.env.LINE_LOGIN_CHANNEL_ID
  process.env.LINE_LOGIN_CHANNEL_ID = channel
  const subject = fixtureLineSubject()
  const app = identityApp()
  let uid = ''
  try {
    const results = await Promise.all(
      Array.from({ length: 4 }, () => registerVerifiedLineIdentity(channel, subject)),
    )
    uid = results[0]
    assert.deepEqual(results, Array(4).fill(uid))
    assert.equal((await getAuth(app).getUser(uid)).uid, uid)
    assert.equal((await personalAccount(uid))?.name, 'LINE 使用者')
    assert.deepEqual(await principalForLineAccount(subject), { subject: uid })
    assert.equal(await uidForRegisteredLineUser(channel, subject), uid)
    assert.equal(await uidForRegisteredLineUser(channel + '-other', subject), undefined)
    assert.ok(await tokenForRegisteredLineUser(channel, subject))
    const signedIn = await fetch(
      'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=demo',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          token: await tokenForRegisteredLineUser(channel, subject),
          returnSecureToken: true,
        }),
      },
    )
    assert.equal(signedIn.status, 200)
    const { idToken } = await signedIn.json()
    const request = new Request('http://localhost/private', {
      headers: { authorization: 'Bearer ' + idToken },
    })
    assert.equal(await withPrincipal(request, null, ({ subject: actor }) => actor), uid)
    const sessionResponse = await manageFirebaseSession(
      new Request('http://localhost/api/firebase-session', {
        method: 'POST',
        headers: { origin: 'http://localhost', 'content-type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }),
    )
    assert.equal(sessionResponse.status, 204)
    const cookie = sessionResponse.headers.get('set-cookie')?.split(';')[0]
    assert.ok(cookie?.startsWith('firebase_session='))
    if (!cookie) throw new Error('Firebase Session 缺少 Cookie')
    assert.equal(
      await withPrincipal(
        new Request('http://localhost/private', {
          headers: { cookie },
        }),
        null,
        ({ subject: actor }) => actor,
      ),
      uid,
    )
    assert.equal(
      (
        await manageFirebaseSession(
          new Request('http://localhost/api/firebase-session', {
            method: 'DELETE',
            headers: { origin: 'http://malicious.local' },
          }),
        )
      ).status,
      403,
    )
    assert.deepEqual(
      await withPrincipal(
        new Request('http://localhost/private', {
          headers: { authorization: 'Bearer invalid', cookie: 'session=legacy' },
        }),
        null,
        ({ subject: actor }) => actor,
      ),
      { status: 'unauthenticated' },
    )
    await assert.rejects(registerVerifiedLineIdentity(channel, 'invalid'))
  } finally {
    if (previousChannel === undefined) delete process.env.LINE_LOGIN_CHANNEL_ID
    else process.env.LINE_LOGIN_CHANNEL_ID = previousChannel
    if (uid) await removeFixtureProfile(getFirestore(app), uid)
    await getAuth(app)
      .deleteUser(uid)
      .catch(() => {})
  }
})

test('Firestore 在同一版本保護組織所有權、成員撤銷與刪除前置條件', async () => {
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8080')
  const app = identityApp()
  const firestore = getFirestore(app)
  const store = firestoreOwnership(firestore)
  const org = firestore.collection('accounts').doc()
  const orgId = 'organization:' + org.id
  const project = firestore.collection('projects').doc()
  const first = await registerVerifiedLineIdentity('ownership-fixture', fixtureLineSubject())
  const second = await registerVerifiedLineIdentity('ownership-fixture', fixtureLineSubject())
  const ownership = ownershipServices(
    store,
    mayManageOwners,
    async (id) => (await firestore.collection('users').doc(id).get()).exists,
  )

  try {
    const creates = await Promise.all([
      ownership.create(orgId, first, '組織'),
      ownership.create(orgId, first, '組織'),
    ])
    assert.deepEqual(creates, [
      { status: 'ok', version: 1 },
      { status: 'ok', version: 1 },
    ])
    assert.deepEqual(await store.memberships(second), [])
    assert.deepEqual(
      await ownership.change(
        first,
        orgId,
        1,
        () => ({ members: [first, second], directOwners: [first, second] }),
        second,
      ),
      { status: 'ok', version: 2 },
    )
    const changes = await Promise.all([
      ownership.change(first, orgId, 2, () => ({ members: [first], directOwners: [first] })),
      ownership.change(second, orgId, 2, () => ({ members: [second], directOwners: [second] })),
    ])
    assert.equal(changes.filter(({ status }) => status === 'ok').length, 1)
    const facts = await store.read(orgId)
    assert.ok(facts)
    assert.equal(facts.version, 3)
    assert.equal(facts.members.length, 1)
    assert.deepEqual(facts.members, facts.directOwners)
    const [owner] = facts.members
    const removed = owner === first ? second : first
    assert.deepEqual(await store.memberships(removed), [])
    assert.deepEqual(await ownership.inspect(orgId, removed), { status: 'forbidden' })
    assert.deepEqual(
      await ownership.change(owner, orgId, 3, () => ({ members: [], directOwners: [] })),
      { status: 'last-owner' },
    )
    await project.set({ ownerId: orgId })
    assert.deepEqual(await ownership.remove(owner, orgId, 3), { status: 'conflict' })
    await project.delete()
    assert.deepEqual(await ownership.remove(owner, orgId, 3), { status: 'ok', version: 4 })
    assert.deepEqual(await ownership.create(orgId, first, '組織'), { status: 'ok', version: 1 })
    assert.equal(await store.read(orgId), undefined)
  } finally {
    await Promise.all([
      firestore.collection('accounts').doc(orgId).delete(),
      firestore.collection('accountCreationReceipts').doc(orgId).delete(),
      removeFixtureProfile(firestore, first),
      removeFixtureProfile(firestore, second),
      project.delete(),
      getAuth(app).deleteUsers([first, second]),
    ])
  }
})
