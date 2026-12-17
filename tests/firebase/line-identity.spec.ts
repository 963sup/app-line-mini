import {
  handleRegistration,
  lineAccountRegistration,
} from '../../src/bootstrap/operations/line-identity/line-account-registration.server.ts'
import { receive } from '../../src/infrastructure/integrations/line/messaging/webhook/receive.server.ts'

import { lineEntries } from '../../src/environments/line.ts'
import { personalAccount } from '../../src/infrastructure/persistence/account/firestore/personal-account.server.ts'
import { accountOwnershipStore } from '../../src/bootstrap/operations/account/ownership/ownership-store.server.ts'
import { ownershipServices } from '../../src/contexts/account/application/services/ownership/ownership.ts'
import { mayManageOwners } from '../../src/bootstrap/operations/iam/account-access.server.ts'
import assert from 'node:assert/strict'
import { exchangeLineToken } from '../../src/bootstrap/operations/line-identity/line-firebase-token.server.ts'
import { emulatorIdToken } from '../support/firebase-auth.ts'
import { resolveLineResource } from '../../src/bootstrap/operations/line-messaging/line-resource-scope.server.ts'
import { withFirestoreTransactionScope } from '../../src/infrastructure/integrations/firebase-admin/firestore/transaction-scope.server.ts'
import { createHash, createHmac, randomUUID } from 'node:crypto'
import test from 'node:test'
import { getFirestore } from 'firebase-admin/firestore'
import { adminApp } from '../../src/infrastructure/integrations/firebase-admin/app.server.ts'
import {
  lineIdentity,
  registeredBindingState as lineIdentityBinding,
} from '../../src/bootstrap/operations/account/line-identity.server.ts'
import { getAuth } from 'firebase-admin/auth'
import {
  principalForLineAccount,
  withPrincipal,
} from '../../src/bootstrap/operations/account/principal.server.ts'
import { manageFirebaseSession } from '../../src/bootstrap/operations/account/identity/firebase-session.server.ts'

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

const { registerVerifiedLineIdentity, tokenForRegisteredLineUser, uidForRegisteredLineUser } =
  lineIdentity

void test('LINE 註冊併發與重送只建立一個 Firebase UID', async () => {
  const channel = lineEntries.full.channelId
  const subject = fixtureLineSubject()
  const app = adminApp()
  let uid = ''
  try {
    const results = await Promise.all(
      Array.from({ length: 4 }, () => registerVerifiedLineIdentity(channel, subject)),
    )
    uid = results[0]
    assert.deepEqual(results, Array(4).fill(uid))
    assert.equal((await getAuth(app).getUser(uid)).uid, uid)
    const user = await personalAccount(uid)
    assert.equal(user?.kind, 'User')
    assert.equal(user.id, uid)
    assert.equal(user.displayName, 'LINE 使用者')
    assert.deepEqual(await principalForLineAccount(subject), { subject: uid })
    assert.equal(await uidForRegisteredLineUser(channel, subject), uid)
    assert.equal(await uidForRegisteredLineUser(channel + '-other', subject), undefined)
    assert.ok(await tokenForRegisteredLineUser(channel, subject))
    const signedIn = await fetch(
      `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=demo`,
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
    if (uid) await removeFixtureProfile(getFirestore(app), uid)
    await getAuth(app)
      .deleteUser(uid)
      .catch(() => {})
  }
})

void test('Firestore 在同一版本保護組織所有權、成員撤銷與刪除前置條件', async () => {
  const app = adminApp()
  const firestore = getFirestore(app)
  const store = accountOwnershipStore(firestore)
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
    const target = { accountId: orgId, userId: second }
    assert.deepEqual(
      await ownership.change(first, { ...target, action: 'add-member', expectedVersion: 1 }),
      { status: 'ok', version: 2 },
    )
    assert.deepEqual(
      await ownership.change(first, { ...target, action: 'grant', expectedVersion: 2 }),
      { status: 'ok', version: 3 },
    )
    const removal = { action: 'remove-member', accountId: orgId, expectedVersion: 3 } as const
    const changes = await Promise.all([
      ownership.change(first, { ...removal, userId: second }),
      ownership.change(second, { ...removal, userId: first }),
    ])
    assert.equal(changes.filter(({ status }) => status === 'ok').length, 1)
    const facts = await store.read(orgId)
    assert.ok(facts)
    assert.equal(facts.version, 4)
    assert.equal(facts.members.length, 1)
    assert.deepEqual(facts.members, facts.directOwners)
    const [owner] = facts.members
    const removed = owner === first ? second : first
    assert.deepEqual(await store.memberships(removed), [])
    assert.deepEqual(await ownership.inspect(orgId, removed), { status: 'forbidden' })
    assert.deepEqual(
      await ownership.change(owner, { ...removal, userId: owner, expectedVersion: 4 }),
      { status: 'last-owner' },
    )
    await project.set({ ownerId: orgId })
    assert.deepEqual(await ownership.remove(owner, orgId, 4), { status: 'conflict' })
    await project.delete()
    assert.deepEqual(await ownership.remove(owner, orgId, 4), { status: 'ok', version: 5 })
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

void test('四個入口沿用既有 UID 與 Repository 管理權，雙 UID 衝突拒絕登入及重註冊', async (t) => {
  const db = getFirestore(adminApp())
  const user = fixtureLineSubject()
  const uid = 'existing-' + randomUUID()
  const namespace = lineEntries.full.channelId
  const binding = (channel: string) =>
    db.collection('lineIdentities').doc(
      createHash('sha256')
        .update(JSON.stringify([channel, user]))
        .digest('hex'),
    )
  const primary = binding(namespace)
  const alternate = binding(lineEntries.miniApp.channelId)
  const repo = db.collection('repositories').doc()
  const auth = getAuth(adminApp())
  await auth.createUser({ uid })
  t.after(async () => {
    await db
      .batch()
      .delete(repo)
      .delete(primary)
      .delete(alternate)
      .delete(db.doc('users/' + uid))
      .commit()
    await auth.deleteUser(uid)
  })
  await db
    .batch()
    .create(primary, { uid })
    .create(db.doc('users/' + uid), { type: 'user', bindingId: primary.id })
    .create(repo, { ownerId: uid, archived: false })
    .commit()
  const originalFetch = globalThis.fetch
  t.mock.method(globalThis, 'fetch', async (url: RequestInfo | URL, init?: RequestInit) => {
    if (!(url instanceof Request ? url.url : url.toString()).endsWith('/oauth2/v2.1/verify'))
      return originalFetch(url, init)
    const body = new URLSearchParams(
      typeof init?.body === 'string' || init?.body instanceof URLSearchParams
        ? init.body
        : undefined,
    )
    const entry = Object.values(lineEntries).find((e) => e.liffId === body.get('id_token'))
    if (!entry || body.get('client_id') !== entry.channelId)
      return new Response(null, { status: 400 })
    return Response.json({
      iss: 'https://access.line.me',
      sub: user,
      aud: entry.channelId,
      exp: Date.now() / 1000 + 3600,
    })
  })
  const login = (idToken: string) =>
    exchangeLineToken(
      new Request('http://localhost/api/firebase-token', {
        method: 'POST',
        headers: { origin: 'http://localhost' },
        body: JSON.stringify({ idToken }),
      }),
    )
  // 已通過 LINE 驗證的憑證仍須先交換成 Firebase ID token 才能建立 Session。
  const wrongSession = await manageFirebaseSession(
    new Request('http://localhost/api/firebase-session', {
      method: 'POST',
      headers: { origin: 'http://localhost', 'content-type': 'application/json' },
      body: JSON.stringify({ idToken: lineEntries.miniApp.liffId }),
    }),
  )
  assert.equal(wrongSession.status, 401)
  assert.equal(wrongSession.headers.has('set-cookie'), false)
  for (const entry of Object.values(lineEntries)) {
    const session = await login(entry.liffId)
    assert.equal(session.status, 200)
    const result = await emulatorIdToken((await session.json()).customToken)
    assert.equal(result.uid, uid)
    if (entry === lineEntries.miniApp) {
      const wrongExchange = await login(result.idToken)
      assert.equal(wrongExchange.status, 401)
      assert.equal('customToken' in (await wrongExchange.json()), false)
    }
    const access = await withPrincipal(
      new Request('http://localhost/private', {
        headers: { authorization: 'Bearer ' + result.idToken },
      }),
      null,
      (actor) =>
        db.runTransaction((tx) =>
          withFirestoreTransactionScope(db, tx, (scope) =>
            resolveLineResource(scope, { kind: 'Repository', id: repo.id }, actor.subject),
          ),
        ),
    )
    assert.equal(access.status, 'ok')
  }
  await alternate.create({ uid: 'another-existing-uid' })
  assert.equal((await login(lineEntries.miniApp.liffId)).status, 403)
  await assert.rejects(registerVerifiedLineIdentity(namespace, user), /綁定衝突/)
  assert.equal((await primary.get()).get('uid'), uid)
  assert.equal((await alternate.get()).get('uid'), 'another-existing-uid')
})

void test('推薦分享連結經首次確認建帳；並發及既有帳戶保留首次歸屬', async (t) => {
  const { referralShareUrl } =
    await import('../../src/infrastructure/integrations/line/mini-app/sharing.ts')
  const subject = fixtureLineSubject()
  const channel = lineEntries.full.channelId
  const inviter = await registerVerifiedLineIdentity(channel, fixtureLineSubject())
  const share = new URL(referralShareUrl(inviter))
  const referral = new URL(share.searchParams.get('text')!.split(' ').at(-1)!).searchParams.get(
    'ref',
  )
  assert.equal(referral, inviter)
  const originalFetch = globalThis.fetch
  t.mock.method(globalThis, 'fetch', (url: RequestInfo | URL, init?: RequestInit) => {
    if (!(url instanceof Request ? url.url : url.toString()).endsWith('/oauth2/v2.1/verify'))
      return originalFetch(url, init)
    return Promise.resolve(
      Response.json({
        iss: 'https://access.line.me',
        aud: lineEntries.miniApp.channelId,
        sub: subject,
        exp: Date.now() / 1000 + 60,
      }),
    )
  })
  const exchange = (registerWithReferral?: string) =>
    exchangeLineToken(
      new Request('http://localhost/api/firebase-token', {
        method: 'POST',
        headers: { origin: 'http://localhost' },
        body: JSON.stringify({ idToken: 'verified-fixture', registerWithReferral }),
      }),
    )
  const initial = await exchange()
  assert.equal(initial.status, 403)
  assert.equal((await initial.json()).canRegister, true)
  assert.equal((await exchange('../invalid')).status, 400)
  const confirmations = await Promise.all([exchange(inviter), exchange(inviter)])
  assert.deepEqual(
    confirmations.map((r) => r.status),
    [200, 200],
  )
  const uid = await uidForRegisteredLineUser(channel, subject)
  assert.ok(uid)
  assert.equal((await exchange(uid)).status, 200)
  const db = getFirestore(adminApp())
  assert.equal((await db.doc('users/' + uid).get()).get('referredBy'), inviter)
  await getAuth(adminApp()).updateUser(uid, { disabled: true })
  assert.equal((await (await exchange(inviter)).json()).canRegister, false)
})

function privateRegistration(subject = fixtureLineSubject()) {
  const destination = fixtureLineSubject()
  const secret = randomUUID()
  let clock = Date.now()
  let time = clock - 2000
  let checks = 0
  async function send(
    text: string,
    id = randomUUID(),
    timestamp = ++time,
    source = 'user',
    signed = true,
  ) {
    const body = JSON.stringify({
      destination,
      events: [
        {
          mode: 'active',
          type: 'message',
          source: { type: source, userId: subject },
          message: { id, type: 'text', text },
          webhookEventId: id,
          timestamp,
          replyToken: id,
        },
      ],
    })
    const response: Array<string> = []
    const result = await receive(
      new Request('https://example.test/', {
        method: 'POST',
        body,
        headers: {
          'x-line-signature': createHmac('sha256', signed ? secret : 'wrong')
            .update(body)
            .digest('base64'),
        },
      }),
      secret,
      lineAccountRegistration(),
      () => assert.fail(),
      (batch) =>
        handleRegistration(
          batch,
          new Set(),
          (_, value) =>
            Promise.try(() => {
              response.push(value)
            }),
          (bot) =>
            Promise.try(() => {
              checks++
              assert.equal(bot, destination)
            }),
          () => clock,
        ),
    )
    assert.equal(result.status, signed ? 200 : 403)
    return response.join('')
  }
  return {
    send,
    subject,
    checks: () => checks,
    expire() {
      clock += 600_000
      time = clock - 100
    },
    uid: () => uidForRegisteredLineUser(lineEntries.full.channelId, subject),
  }
}

void test('signed private registration isolates drafts, rejects stale events and replays a completed claim', async () => {
  const a = privateRegistration()
  const name = 'p2-' + randomUUID().replaceAll('-', '')
  assert.equal(await a.send('註冊', undefined, undefined, 'user', false), '')
  assert.equal(await a.send('註冊', undefined, undefined, 'group'), '')
  assert.equal(await a.send('hello'), '')
  assert.equal(a.checks(), 0)
  assert.match(await a.send('註冊'), /顯示名稱/)
  assert.equal(await privateRegistration(a.subject).send('wrong bot'), '')
  assert.match(await a.send('a\nb'), /單行/)
  const event = randomUUID()
  assert.match(await a.send('小明', event), /公開 ID/)
  assert.match(await a.send('小明', event), /公開 ID/)
  assert.equal(await a.send(name, undefined, Date.now() - 6000), '')
  assert.match(await a.send('API'), /保留字/)
  assert.equal(await a.uid(), undefined)
  const final = randomUUID()
  const results = await Promise.all([
    a.send(name.toUpperCase(), final),
    a.send(name.toUpperCase(), final),
  ])
  assert.ok(results.every((r) => r.includes('已註冊')))
  const uid = await a.uid()
  assert.ok(uid)
  const db = getFirestore(adminApp())
  const profile = await db.collection('users').doc(uid).get()
  assert.equal(profile.get('displayName'), '小明')
  assert.deepEqual(profile.get('username'), { name, version: 1 })
  assert.deepEqual((await db.collection('accountUsernames').doc(name).get()).data(), {
    kind: 'User',
    id: uid,
  })
  assert.equal(a.checks(), 1)
  assert.match(await a.send('註冊'), /已有帳戶/)
  assert.equal(await a.uid(), uid)
})

void test('two registrations race, losing identity has no binding and can retry without restarting', async () => {
  const a = privateRegistration(),
    b = privateRegistration()
  const name = 'p2-' + randomUUID().replaceAll('-', '')
  for (const user of [a, b]) {
    await user.send('註冊')
    await user.send('測試')
  }
  const results = await Promise.all([a.send(name), b.send(name.toUpperCase())])
  assert.equal(results.filter((r) => r.includes('已註冊')).length, 1)
  const loser = results[0].includes('已有人') ? a : b
  assert.equal(await loser.uid(), undefined)
  assert.equal(
    (await lineIdentityBinding(lineEntries.full.channelId, loser.subject)).state,
    'unregistered',
  )
  assert.match(await loser.send(name + '1'), /已註冊/)
  assert.notEqual(await a.uid(), await b.uid())
})

void test('cancellation, expired drafts and concurrent referral cannot assign an unsolicited username', async () => {
  const a = privateRegistration()
  await a.send('註冊')
  a.expire()
  assert.match(await a.send('Name'), /逾時/)
  await a.send('註冊')
  assert.match(await a.send('取消'), /取消/)
  assert.equal(await a.send('ignored'), '')
  await a.send('註冊')
  await a.send('Name')
  const uid = await registerVerifiedLineIdentity(lineEntries.full.channelId, a.subject)
  assert.match(await a.send('free-name'), /已有帳戶/)
  assert.equal(
    (await getFirestore(adminApp()).collection('users').doc(uid).get()).get('username'),
    undefined,
  )
})
