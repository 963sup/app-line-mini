import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../tests/support/firestore.ts'
import { firestoreStars } from '../../adapters/out/firestore-stars.server.ts'
import { execute } from '../../application/commands/set-star.ts'

test('星標唯一、重送及撤權，取消保留來源', async (t) => {
  const db = firestoreTest(t)
  const account = db.doc('accounts/organization:x')
  await Promise.all([
    db.doc('users/reader').set({ displayName: 'reader' }),
    account.set({ version: 1, members: ['reader'], directOwners: [] }),
    db.doc('repositories/r').set({ ownerId: 'organization:x', name: 'r', nameKey: 'r', archived: false }),
  ])
  const { set, reader: read } = firestoreStars(db, 'reader')
  assert.ok((await Promise.all([set('r', true), set('r', true)])).every(Boolean))
  assert.deepEqual(await read.summary('r'), { starred: true, count: 1 })
  await account.update({ version: 2, members: [] })
  assert.equal(await read.summary('r'), undefined)
  assert.deepEqual(await read.list(), [])
  assert.equal((await execute('r', true, set)).status, 'not-found')
  await account.update({ version: 3, members: ['reader'] })
  assert.ok(await set('r', false))
  assert.ok(await set('r', false))
  assert.deepEqual(await read.summary('r'), { starred: false, count: 0 })
})
