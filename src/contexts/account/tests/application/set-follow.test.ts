import test from 'node:test'
import assert from 'node:assert/strict'
import { firestoreTest } from '../../../../../tests/support/firestore.ts'
import { readFirestoreProfile, setFirestoreFollow } from '../../adapters/out/firestore-follow.server.ts'
import { execute } from '../../application/commands/set-follow.ts'

test('使用者公開欄位、方向、並行去重及刪除清理', async (t) => {
  const db = firestoreTest(t)
  await db.doc('users/u').set({ displayName: '甲', privateValue: 'private-a' })
  await db.doc('users/v').set({ displayName: '乙', privateValue: 'private-b' })
  const read = readFirestoreProfile(db, 'u'),
    set = setFirestoreFollow(db, 'u')
  assert.deepEqual(await read('v'), {
    profile: { id: 'v', displayName: '乙' },
    following: false,
    people: [],
  })
  assert.equal((await execute('u', 'u', true, true, set)).status, 'invalid')
  assert.deepEqual(await Promise.all([set('v', true), set('v', true)]), [true, true])
  assert.equal((await read('v'))?.following, true)
  assert.deepEqual((await read('u', 'following'))?.people, [{ id: 'v', displayName: '乙' }])
  assert.deepEqual((await readFirestoreProfile(db, 'v')('v', 'followers'))?.people, [
    { id: 'u', displayName: '甲' },
  ])
  assert.deepEqual((await read('v', 'following'))?.people, [])
  assert.ok(await set('v', false))
  assert.ok(await set('v', false))
  assert.deepEqual((await read('u', 'following'))?.people, [])
  assert.ok(await set('v', true))
  await db.doc('users/v').delete()
  assert.equal(await read('v'), undefined)
  assert.equal(await set('v', true), false)
  assert.deepEqual((await read('u', 'following'))?.people, [])
})
