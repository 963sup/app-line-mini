import { repositoryEventBus } from '../../../../composition/repository-event-bus.server.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { firestoreTest } from '../../../../../tests/support/firestore.ts'
import { firestoreIssues } from '../../../repository/composition/persistence.server.ts'
import { firestoreInbox } from '../../adapters/out/firestore-inbox.server.ts'

test('來源指派原子保存事件、收件者狀態獨立，撤權後停止投影', async (t) => {
  const db = firestoreTest(t)
  const account = db.doc('accounts/organization:a')
  await Promise.all([
    db.doc('users/u').set({ displayName: 'u' }),
    db.doc('users/m').set({ displayName: 'm' }),
    account.set({ version: 1, members: ['u', 'm'], directOwners: ['u'] }),
    db.doc('repositories/r').set({ ownerId: 'organization:a', name: 'r', nameKey: 'r', archived: false }),
    db.doc('issues/i').set({ repositoryId: 'r', number: 1, version: 1, title: 'source', assigneeId: null, closeReason: null }),
  ])
  const issues = firestoreIssues(db).commands({ id: 'r', ownerId: 'organization:a', ownerVersion: 1, subject: 'u' }, repositoryEventBus(db))
  const read = firestoreInbox(db, 'm').read
  assert.deepEqual(await read(), [])
  assert.ok(await issues.change('i', 1, { action: 'assign', assigneeId: 'm' }))
  assert.equal(await issues.change('i', 1, { action: 'assign', assigneeId: 'm' }), undefined)
  assert.ok(await issues.change('i', 2, { action: 'assign', assigneeId: 'm' }))
  assert.deepEqual(
    (await read()).map((n) => [n.issueId, n.version, n.read]),
    [['i', 2, false]],
  )
  assert.deepEqual(await firestoreInbox(db, 'u').read(), [])
  const change = firestoreInbox(db, 'm').set,
    state = { issueId: 'i', version: 2, field: 'read' as const, value: true }
  assert.equal(await firestoreInbox(db, 'u').set(state), false)
  assert.ok(await change(state))
  assert.ok(await change(state))
  assert.ok(await change({ ...state, field: 'saved' }))
  assert.deepEqual(
    (await read()).map((n) => [n.read, n.saved, n.done]),
    [[true, true, false]],
  )
  assert.ok(await issues.change('i', 3, { action: 'assign', assigneeId: null }))
  assert.ok(await issues.change('i', 4, { action: 'assign', assigneeId: 'm' }))
  assert.equal((await read()).length, 2)
  await account.update({ version: 2, members: ['u'] })
  assert.deepEqual(await read(), [])
  assert.equal(await change(state), false)
})
