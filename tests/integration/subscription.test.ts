import { firestoreStars } from '../../src/bootstrap/dependencies/repository/firestore/stars.server.ts'
import { firestoreRepositories } from '../../src/bootstrap/dependencies/repository/firestore/repository.server.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { firestoreTest } from '../support/firestore.ts'
import { repositorySubscription } from '../../src/bootstrap/dependencies/repository/firestore/repository-subscription.server.ts'

void test('個人庫關注依本人授權，重送保留訂閱起點，與星標獨立', async (t) => {
  const db = firestoreTest(t)
  await db.doc('users/owner').set({ displayName: 'Owner' })
  await db.doc('users/other').set({ displayName: 'Other' })
  await db.doc('repositories/r').set({ ownerId: 'owner', name: 'test', nameKey: 'test' })
  assert.equal((await repositorySubscription(db, 'other', 'r', true)).status, 'not-found')
  const query = (value?: boolean) => repositorySubscription(db, 'owner', 'r', value)
  assert.deepEqual(await query(), {
    status: 'ok',
    watching: false,
    policy: { mode: 'participating' },
  })
  assert.deepEqual(await query(true), {
    status: 'ok',
    watching: true,
    policy: { mode: 'legacy-closures' },
  })
  const subscriptions = db.collection('repositorySubscriptions')
  const initial = await subscriptions.get()
  assert.equal(initial.size, 1)
  const [record] = initial.docs
  assert.ok(record)
  const since = record.get('since')
  assert.ok(typeof since === 'number' && Number.isFinite(since))
  const people = { action: 'inspect-people', ownerId: 'owner', repositoryId: 'r' } as const
  const repositories = firestoreRepositories(db)
  const stars = firestoreStars(db, 'owner')
  assert.equal(await stars.set('r', true), true)
  assert.deepEqual(await repositories.namedAccess('owner', people), {
    status: 'ok',
    watchers: ['owner'],
    stargazers: ['owner'],
  })
  assert.equal((await repositories.namedAccess('other', people)).status, 'forbidden')
  assert.equal(await stars.set('r', false), true)
  const again = await query(true)
  assert.deepEqual(again, { status: 'ok', watching: true, policy: { mode: 'legacy-closures' } })
  assert.deepEqual(await repositories.namedAccess('owner', people), {
    status: 'ok',
    watchers: ['owner'],
    stargazers: [],
  })
  assert.ok(await stars.set('r', true))
  const replayed = await subscriptions.get()
  assert.deepEqual(
    replayed.docs.map((doc) => [doc.id, doc.get('since')]),
    [[record.id, since]],
  )
  assert.deepEqual(await query(false), {
    status: 'ok',
    watching: false,
    policy: { mode: 'participating' },
  })
  assert.deepEqual(await repositories.namedAccess('owner', people), {
    status: 'ok',
    watchers: [],
    stargazers: ['owner'],
  })
  assert.ok(await stars.set('r', false))
  await query(true)
  assert.ok(await firestoreRepositories(db).remove('owner', 'r'))
  assert.equal((await subscriptions.get()).size, 0)
})
