import assert from 'node:assert/strict'
import test from 'node:test'
import type { TestContext } from 'node:test'
import { firestoreTest } from '../support/firestore.ts'
import {
  changeUsernameForActor,
  readManagedUsername,
  readUsernameForActor,
} from '../../src/bootstrap/operations/account/username/username.server.ts'
import { firestoreUnitOfWork } from '../../src/infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import { firestoreUsernames } from '../../src/infrastructure/persistence/account/firestore/username.server.ts'
import { changeUsername } from '../../src/contexts/account/contracts/application.ts'
import type { UsernameTarget } from '../../src/contexts/account/contracts/application.ts'
import { mayManageOwners } from '../../src/bootstrap/operations/iam/account-access.server.ts'

const alice = { kind: 'User', id: 'alice' } as const
const bob = { kind: 'User', id: 'bob' } as const
const org = {
  kind: 'Organization',
  id: 'organization:10000000-0000-4000-8000-000000000001',
} as const

async function fixture(t: TestContext) {
  const db = firestoreTest(t)
  await db.doc('users/alice').create({ displayName: 'Alice' })
  await db.doc('users/bob').create({ displayName: 'Bob' })
  const organization = db.collection('accounts').doc(org.id)
  await organization.create({
    name: 'Org',
    members: ['alice', 'bob'],
    directOwners: ['bob'],
    version: 12,
  })
  const write = (
    subject: string,
    target: UsernameTarget,
    username: string,
    expectedVersion: number,
    requestId: string,
  ) =>
    changeUsernameForActor(
      { subject },
      { subject, target, username, expectedVersion, requestId },
      db,
    )
  const read = (subject: string, lookup: UsernameTarget | string) =>
    readUsernameForActor({ subject }, lookup, db)
  // Compare all records, including update times, to catch even a rewrite with identical content.
  const snapshot = () =>
    Promise.all(
      ['users', 'accounts', 'accountUsernames', 'accountUsernameReceipts'].map(async (collection) =>
        (await db.collection(collection).get()).docs.map((doc) => [
          doc.id,
          doc.data(),
          doc.updateTime,
        ]),
      ),
    )
  return { db, organization, write, read, snapshot }
}

void test('User and Organization race for the same normalized name across independent owners', async (t) => {
  const { write, read, snapshot } = await fixture(t)
  const results = await Promise.all([
    write('alice', alice, 'Common', 0, 'a'),
    write('bob', org, 'COMMON', 0, 'b'),
  ])
  assert.deepEqual(results.map((r) => r.status).sort(), ['conflict', 'ok'])
  const won = results[0].status === 'ok'
  const winner = won ? alice : org
  const actor = won ? 'alice' : 'bob'
  assert.deepEqual(await read(actor, 'common'), {
    status: 'current',
    target: winner,
    username: 'common',
    version: 1,
  })
  assert.deepEqual(await read(won ? 'bob' : 'alice', won ? org : alice), {
    status: 'unassigned',
    version: 0,
  })
  const [, , names, receipts] = await snapshot()
  assert.equal(names.length, 1)
  assert.equal(receipts.length, 1)
})

void test('simultaneous redelivery commits once and racing renames cannot both advance a version', async (t) => {
  const { write, read, snapshot } = await fixture(t)
  const submit = () => write('alice', alice, 'First', 0, 'request')
  const success = { status: 'ok', username: 'first', version: 1 }
  assert.deepEqual(await Promise.all([submit(), submit()]), [success, success])
  const result = await Promise.all([
    write('alice', alice, 'next', 1, 'one'),
    write('alice', alice, 'other', 1, 'two'),
  ])
  assert.deepEqual(result.map((r) => r.status).sort(), ['conflict', 'ok'])
  const next = result[0].status === 'ok' ? 'next' : 'other'
  const state = await snapshot()
  assert.equal(state[2].length, 2)
  assert.equal(state[3].length, 2)
  assert.deepEqual(await submit(), success)
  assert.equal((await write('alice', alice, 'reused', 0, 'request')).status, 'conflict')
  assert.equal((await write('alice', alice, 'First', 2, 'request')).status, 'conflict')
  assert.equal((await write('alice', alice, 'late', 1, 'stale')).status, 'conflict')
  assert.deepEqual(await read('alice', 'first'), {
    status: 'redirect',
    target: alice,
    username: next,
    version: 2,
  })
  assert.deepEqual(await snapshot(), state)
})

void test('aliases stay reserved through rename, reclaim and account deletion', async (t) => {
  const { write, read, snapshot, db } = await fixture(t)
  for (const [version, name] of ['ming', 'wang', 'chen'].entries()) {
    assert.equal((await write('alice', alice, name, version, name)).status, 'ok')
  }
  assert.deepEqual(await read('alice', 'Ming'), {
    status: 'redirect',
    target: alice,
    username: 'chen',
    version: 3,
  })
  assert.deepEqual(await write('alice', alice, 'MING', 3, 'back'), {
    status: 'ok',
    username: 'ming',
    version: 4,
  })
  assert.deepEqual(await write('alice', alice, 'Ming', 4, 'noop'), {
    status: 'ok',
    username: 'ming',
    version: 4,
  })
  assert.deepEqual(await read('alice', 'chen'), {
    status: 'redirect',
    target: alice,
    username: 'ming',
    version: 4,
  })
  assert.equal((await read('bob', 'ming')).status, 'not-found')
  await db.doc('users/alice').delete()
  const state = await snapshot()
  for (const name of ['ming', 'wang', 'chen']) {
    assert.equal((await read('alice', name)).status, 'not-found')
    assert.equal((await write('bob', bob, name, 0, name)).status, 'conflict')
  }
  assert.deepEqual(await snapshot(), state)
})

void test('current membership and ownership gate requests, reads and replay, including across targets', async (t) => {
  const { db, organization, write, read, snapshot } = await fixture(t)
  const before = await snapshot()
  assert.equal((await write('alice', org, 'org-name', 0, 'org')).status, 'forbidden')
  assert.equal((await write('alice', bob, 'bob-name', 0, 'x')).status, 'forbidden')
  assert.equal((await write('bob', org, 'API', 0, 'reserved')).status, 'invalid')
  assert.equal((await write('bob', org, 'ok-name', -1, 'bad')).status, 'invalid')
  assert.equal(
    (
      await changeUsernameForActor(
        { subject: 'alice' },
        { subject: 'bob', target: alice, username: 'x', expectedVersion: 0, requestId: 'a' },
        db,
      )
    ).status,
    'forbidden',
  )
  assert.deepEqual(await snapshot(), before)
  const publish = () => write('bob', org, 'org-name', 0, 'org')
  assert.equal((await publish()).status, 'ok')
  assert.equal((await write('bob', bob, 'other-name', 0, 'org')).status, 'conflict')
  assert.equal((await write('bob', org, 'new-org', 1, 'rename')).status, 'ok')
  assert.deepEqual(await read('bob', 'org-name'), {
    status: 'redirect',
    target: org,
    username: 'new-org',
    version: 2,
  })
  assert.equal((await organization.get()).get('version'), 12)
  await organization.update({ members: ['alice'] })
  const revoked = await snapshot()
  assert.equal((await publish()).status, 'forbidden')
  assert.equal((await read('bob', org)).status, 'not-found')
  assert.equal((await write('bob', org, 'blocked', 2, 'blocked')).status, 'forbidden')
  assert.deepEqual(await snapshot(), revoked)
})

void test('abort after staging rolls back name, version and receipt, missing canonical binding fails closed', async (t) => {
  const { db, snapshot, read, write } = await fixture(t)
  const command = {
    subject: 'alice',
    target: alice,
    username: 'first',
    expectedVersion: 0,
    requestId: 'retry',
  }
  const before = await snapshot()
  await assert.rejects(
    firestoreUnitOfWork(db).run(async (scope) => {
      const result = await changeUsername(
        'alice',
        command,
        firestoreUsernames(scope),
        mayManageOwners,
      )
      assert.equal(result.status, 'ok')
      throw Error('abort after staging')
    }),
    /abort after staging/,
  )
  assert.deepEqual(await snapshot(), before)
  assert.equal((await write('alice', alice, 'first', 0, 'retry')).status, 'ok')
  await db.doc('accountUsernames/first').delete()
  const broken = await snapshot()
  assert.equal((await read('alice', alice)).status, 'not-found')
  assert.equal((await write('alice', alice, 'second', 1, 'second')).status, 'inconsistent')
  assert.deepEqual(await snapshot(), broken)
})

void test('the authenticated Firebase client cannot bypass Account or read the private name index', async (t) => {
  const { initializeApp, deleteApp } = await import('firebase/app')
  const { connectFirestoreEmulator, getFirestore, doc, getDoc, setDoc, terminate } =
    await import('firebase/firestore')
  const { emulatorProject, isLoopbackEmulator } =
    await import('../../src/infrastructure/integrations/firebase/emulators/address.ts')
  const host = process.env.FIRESTORE_EMULATOR_HOST
  assert.ok(isLoopbackEmulator(host))
  const { adminFirestore } =
    await import('../../src/infrastructure/integrations/firebase-admin/firestore/firestore.server.ts')
  const uid = 'u-' + crypto.randomUUID().replaceAll('-', '')
  const profile = adminFirestore().doc('users/' + uid)
  await profile.create({ displayName: 'Active' })
  t.after(async () => {
    await profile.delete()
  })
  const app = initializeApp({ projectId: emulatorProject }, uid)
  const client = getFirestore(app)
  connectFirestoreEmulator(client, '127.0.0.1', Number(host.split(':')[1]), {
    mockUserToken: { sub: uid },
  })
  t.after(async () => {
    await terminate(client)
    await deleteApp(app)
  })
  assert.equal((await getDoc(doc(client, 'users', uid, 'achievements', 'check'))).exists(), false)
  const value = { kind: 'User', id: uid }
  for (const path of [
    'users/' + uid,
    'accountUsernames/' + uid,
    'accountUsernameReceipts/' + uid,
    'accountSlugs/' + uid,
  ]) {
    await assert.rejects(getDoc(doc(client, path)), { code: 'permission-denied' })
    await assert.rejects(setDoc(doc(client, path), value), { code: 'permission-denied' })
  }
})

void test('concurrent reuse of an actor request ID for different targets binds only the winning intent', async (t) => {
  const { write, read, snapshot } = await fixture(t)
  const attempts = [
    () => write('bob', bob, 'personal', 0, 'shared'),
    () => write('bob', org, 'company', 0, 'shared'),
  ]
  const results = await Promise.all(attempts.map((submit) => submit()))
  assert.deepEqual(results.map((r) => r.status).sort(), ['conflict', 'ok'])
  const winner = results[0].status === 'ok' ? 0 : 1
  const state = await snapshot()
  assert.equal(state[2].length, 1)
  assert.equal(state[3].length, 1)
  assert.deepEqual(await attempts[winner](), results[winner])
  assert.equal((await attempts[1 - winner]()).status, 'conflict')
  assert.deepEqual(await read('bob', winner === 0 ? org : bob), {
    status: 'unassigned',
    version: 0,
  })
  assert.deepEqual(await snapshot(), state)
})

void test('settings reject a stale session subject before exposing or reserving names', async (t) => {
  const { db, snapshot } = await fixture(t)
  const before = await snapshot()
  const actor = { subject: 'alice' }
  const input = { subject: 'bob', target: alice }
  assert.deepEqual(await readManagedUsername(actor, input), { status: 'forbidden' })
  assert.deepEqual(
    await changeUsernameForActor(
      actor,
      { ...input, username: 'wrong', expectedVersion: 0, requestId: 'wrong' },
      db,
    ),
    { status: 'forbidden' },
  )
  assert.deepEqual(await snapshot(), before)
})

void test('public address checks viewer, current membership and both bindings without writing', async (t) => {
  const { db, write, organization, snapshot, read } = await fixture(t)
  const { resolveUsernameForActor } =
    await import('../../src/bootstrap/operations/account/username/username.server.ts')
  const resolve = (subject: string, username: string, expected = subject) =>
    resolveUsernameForActor({ subject }, { subject: expected, username }, db)
  await write('alice', alice, 'first', 0, 'a')
  await write('alice', alice, 'next', 1, 'b')
  await write('alice', alice, 'last', 2, 'c')
  await write('bob', org, 'team-x', 0, 'o')
  const before = await snapshot()
  assert.equal((await read('bob', 'first')).status, 'not-found')
  for (const name of ['First', 'first', 'NEXT', 'LAST', 'last']) {
    assert.deepEqual(await resolve('bob', name), {
      status: name === 'last' ? 'current' : 'redirect',
      username: 'last',
      target: alice,
    })
  }
  assert.deepEqual(await resolve('alice', 'Team-X'), {
    status: 'redirect',
    username: 'team-x',
    target: org,
  })
  for (const name of ['api', 'a/b', '%61', 'missing', ' a', 'K'])
    assert.deepEqual(await resolve('bob', name), { status: 'not-found' })
  assert.deepEqual(await resolve('bob', 'last', 'alice'), { status: 'forbidden' })
  assert.deepEqual(await resolve('missing', 'first'), { status: 'not-found' })
  assert.deepEqual(await snapshot(), before)
  await organization.update({ members: ['bob'] })
  assert.deepEqual(await resolve('alice', 'team-x'), { status: 'not-found' })
  await db.doc('accountUsernames/last').set(bob)
  assert.deepEqual(await resolve('bob', 'first'), { status: 'not-found' })
  await db.doc('users/alice').delete()
  assert.deepEqual(await resolve('bob', 'first'), { status: 'not-found' })
})
