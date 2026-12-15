import test from 'node:test'
import assert from 'node:assert/strict'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import {
  readFirestoreProfile,
  setFirestoreFollow,
} from '../../../../../infrastructure/persistence/account/firestore/follow.server.ts'
import { setFollow } from '../../../application/commands/follow/set-follow.ts'

void test('使用者公開欄位、方向、並行去重及刪除清理', async (t) => {
  const db = firestoreTest(t)
  await db.doc('users/u').set({ displayName: '甲', privateValue: 'private-a' })
  await db.doc('users/v').set({ displayName: '乙', privateValue: 'private-b' })
  const read = readFirestoreProfile(db, 'u'),
    set = setFirestoreFollow(db, 'u')
  assert.deepEqual(await read('v'), {
    profile: { id: 'v', displayName: '乙' },
    following: false,
    followersCount: 0,
    followingCount: 0,
    people: [],
  })
  assert.equal((await setFollow('u', 'u', true, true, set)).status, 'invalid')
  assert.deepEqual(await Promise.all([set('v', true), set('v', true)]), [true, true])
  assert.equal((await read('v'))?.following, true)
  assert.equal((await read('v'))?.followersCount, 1)
  assert.equal((await read('u'))?.followingCount, 1)
  assert.deepEqual((await read('u', 'following'))?.people, [
    { id: 'v', displayName: '乙', viewerFollows: true },
  ])
  assert.deepEqual((await readFirestoreProfile(db, 'v')('v', 'followers'))?.people, [
    { id: 'u', displayName: '甲', viewerFollows: false },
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

void test('個人狀態只向目前同組織的成員顯示，並在到期後從讀取結果移除', async (t) => {
  const db = firestoreTest(t)
  const organizationId = 'organization:00000000-0000-0000-0000-000000000001'
  const organization = db.doc('accounts/' + organizationId)
  const owner = db.doc('users/owner')
  const status = { message: 'Focusing', emoji: '🎯', busy: true, organizationId, expiresAt: null }
  await Promise.all([
    owner.set({ displayName: 'Owner', profileStatus: status }),
    db.doc('users/member').set({ displayName: 'Member' }),
    db.doc('users/guest').set({ displayName: 'Guest' }),
    organization.set({ members: ['owner', 'member'] }),
  ])
  const read = async (subject: string) =>
    (await readFirestoreProfile(db, subject)('owner'))?.profile.status
  assert.deepEqual(await read('owner'), status)
  assert.deepEqual(await read('member'), status)
  assert.equal(await read('guest'), undefined)
  await organization.update({ members: ['member'] })
  assert.equal(await read('member'), undefined)
  assert.deepEqual(await read('owner'), status)
  await owner.update({ profileStatus: { ...status, organizationId: null } })
  assert.equal((await read('guest'))?.message, 'Focusing')
  await owner.update({ 'profileStatus.expiresAt': Date.now() - 1 })
  assert.equal(await read('guest'), undefined)
  assert.equal(await read('owner'), undefined)
})
