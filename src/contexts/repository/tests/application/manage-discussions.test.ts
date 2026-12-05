import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../tests/support/firestore.ts'
import { firestoreDiscussions } from '../../adapters/out/firestore-discussions.server.ts'
import { execute } from '../../application/commands/manage-discussions.ts'

test('討論分類、回答歸屬、留言與狀態有各自約束', async (t) => {
  const db = firestoreTest(t)
  const account = db.doc('accounts/organization:a')
  const scope = { repositoryId: 'r', ownerId: 'organization:a', subject: 'u', ownerVersion: 1 }
  await Promise.all([
    account.set({ version: 1, members: ['u', 'm'], directOwners: ['u'] }),
    db.doc('repositories/r').set({ ownerId: 'organization:a', name: 'r', nameKey: 'r', archived: false }),
  ])
  await Promise.all([
    db.doc('repositories/other').set({ ownerId: 'm', name: 'o', nameKey: 'o', archived: false }),
    db.doc('issues/issue').set({ repositoryId: 'r', number: 1, title: 'Same number, different resource' }),
  ])
  const admin = firestoreDiscussions(db, scope).submit
  const { submit: member, reader: read } = firestoreDiscussions(db, { ...scope, subject: 'm' })
  const other = firestoreDiscussions(db, { repositoryId: 'other', ownerId: 'm', subject: 'm', ownerVersion: null }).submit
  const category = {
    action: 'create-category' as const,
    id: 'cat',
    name: 'Q',
    format: 'question' as const,
  }
  assert.equal((await execute(false, category, member)).status, 'forbidden')
  assert.ok(await admin(category))
  assert.ok(await admin({ ...category, id: 'open', name: 'Open', format: 'open' }))
  const start = {
    action: 'start' as const,
    id: 'd',
    categoryId: 'cat',
    title: 'question',
    body: 'body',
  }
  assert.equal(await other(start), false)
  assert.ok(await member(start))
  assert.ok(await member(start))
  assert.ok(await member({ ...start, id: 'd2', categoryId: 'open' }))
  assert.deepEqual(
    (await read.list()).map((d) => d.number),
    [2, 1],
  )
  const comment = { action: 'comment' as const, id: 'c', discussionId: 'd', body: 'answer' }
  assert.ok(await member(comment))
  assert.ok(await member(comment))
  assert.ok(await member({ ...comment, id: 'c2', discussionId: 'd2' }))
  const answer = { action: 'answer' as const, discussionId: 'd', version: 1, commentId: 'c' }
  assert.equal(await admin({ ...answer, commentId: 'c2' }), false)
  assert.equal(await admin({ ...answer, commentId: 'c2', discussionId: 'd2' }), false)
  assert.deepEqual((await Promise.all([admin(answer), admin(answer)])).sort(), [false, true])
  assert.equal((await read.detail(1))?.answerId, 'c')
  assert.ok(await admin({ action: 'close', discussionId: 'd', version: 2 }))
  assert.equal(await member({ ...comment, id: 'late' }), false)
  assert.ok(await admin({ action: 'clear-answer', discussionId: 'd', version: 3 }))
  assert.equal((await read.detail(1))?.closed, true)
  assert.ok(await admin({ action: 'reopen', discussionId: 'd', version: 4 }))
  assert.equal((await read.detail(1))?.comments.length, 1)
  await db.doc('repositories/r').update({ archived: true })
  assert.equal(await member({ ...comment, id: 'late' }), false)
  await account.update({ version: 2, members: ['u'] })
  assert.deepEqual(await read.categories(), [])
  assert.equal(await read.detail(1), undefined)
})
