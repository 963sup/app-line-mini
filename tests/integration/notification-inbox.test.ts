import { repositoryEventSubscribers } from '../../src/bootstrap/events/repository-event-bus.server.ts'
import { firestoreEventBus } from '../../src/infrastructure/messaging/event-bus/repository/repository-event-bus.server.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { firestoreTest } from '../support/firestore.ts'
import { firestoreIssues } from '../../src/bootstrap/dependencies/repository/firestore/issue.server.ts'
import { firestoreInbox } from '../../src/bootstrap/dependencies/repository/firestore/inbox.server.ts'

void test('來源指派原子保存事件、收件者狀態獨立，撤權後停止投影', async (t) => {
  const db = firestoreTest(t)
  const account = db.doc('accounts/organization:a')
  await Promise.all([
    db.doc('users/u').set({ displayName: 'u' }),
    db.doc('users/m').set({ displayName: 'm' }),
    account.set({ version: 1, members: ['u', 'm'], directOwners: ['u'] }),
    db
      .doc('repositories/r')
      .set({ ownerId: 'organization:a', name: 'r', nameKey: 'r', archived: false }),
    db.doc('issues/i').set({
      repositoryId: 'r',
      number: 1,
      version: 1,
      title: 'source',
      assigneeId: null,
      closeReason: null,
    }),
  ])
  const issues = firestoreIssues(db).commands(
    { id: 'r', ownerId: 'organization:a', ownerVersion: 1, subject: 'u' },
    firestoreEventBus(db, repositoryEventSubscribers),
  )
  const read = async () => (await firestoreInbox(db, 'm').read()).notices
  assert.deepEqual(await read(), [])
  assert.ok(await issues.change('i', 1, { action: 'assign', assigneeId: 'm' }))
  assert.equal(await issues.change('i', 1, { action: 'assign', assigneeId: 'm' }), undefined)
  assert.ok(await issues.change('i', 2, { action: 'assign', assigneeId: 'm' }))
  assert.deepEqual(
    (await read()).map((n) => [n.issueId, n.version, n.read]),
    [['i', 2, false]],
  )
  assert.deepEqual((await firestoreInbox(db, 'u').read()).notices, [])
  const change = firestoreInbox(db, 'm').set,
    state = { threadIds: [(await read())[0].threadId], field: 'read' as const, value: true }
  assert.equal(await firestoreInbox(db, 'u').set(state), false)
  assert.ok(await change(state))
  assert.ok(await change(state))
  assert.ok(await change({ ...state, field: 'saved' }))
  assert.deepEqual(
    (await read()).map((n) => [n.read, n.saved, n.done]),
    [[true, true, false]],
  )
  const issue = db.doc('issues/i')
  const beforeDone = (await issue.get()).data()
  assert.ok(await change({ ...state, field: 'done' }))
  assert.deepEqual((await issue.get()).data(), beforeDone)
  assert.deepEqual(await read(), [])
  assert.deepEqual(
    (await firestoreInbox(db, 'm').read({ overview: 'repositories' })).repositories,
    [],
  )
  assert.deepEqual(
    (await firestoreInbox(db, 'm').read({ view: 'subscriptions' })).notices.map((n) => n.threadId),
    state.threadIds,
  )
  assert.ok(await issues.change('i', 3, { action: 'assign', assigneeId: null }))
  assert.ok(await issues.change('i', 4, { action: 'assign', assigneeId: 'm' }))
  const notices = await read()
  assert.deepEqual(
    notices.map((n) => [n.version, n.repositoryName, n.read, n.saved, n.done]),
    [[5, 'r', false, true, false]],
  )
  assert.ok(notices.every((n) => Number.isFinite(n.occurredAt)))
  const subscription = {
    threadIds: [notices[0].threadId],
    field: 'subscribed' as const,
    value: false,
  }
  assert.equal(await firestoreInbox(db, 'u').set(subscription), false)
  assert.ok(await change(subscription))
  assert.ok(await issues.change('i', 5, { action: 'assign', assigneeId: null }))
  assert.ok(await issues.change('i', 6, { action: 'assign', assigneeId: 'm' }))
  assert.deepEqual(
    (await read()).map((n) => [n.version, n.subscribed]),
    [[5, false]],
  )
  assert.ok(await change({ ...subscription, value: true }))
  assert.ok(await issues.change('i', 7, { action: 'assign', assigneeId: null }))
  assert.ok(await issues.change('i', 8, { action: 'assign', assigneeId: 'm' }))
  assert.deepEqual(
    (await read()).map((n) => [n.version, n.subscribed]),
    [[9, true]],
  )
  await account.update({ version: 2, members: ['u'] })
  assert.deepEqual(await read(), [])
  assert.deepEqual(
    (await firestoreInbox(db, 'm').read({ overview: 'repositories' })).repositories,
    [],
  )
  assert.deepEqual(
    (await firestoreInbox(db, 'm').read({ overview: 'subscriptions' })).repositories,
    [],
  )
  assert.equal(await change(state), false)
})

void test('伺服器分頁、批次隔離、來源刪除與並行異動', async (t) => {
  const db = firestoreTest(t)
  await db.doc('repositories/r').set({ ownerId: 'm', name: 'r' })
  const batch = db.batch()
  for (let i = 0; i < 42; i++) {
    const issue = 'i' + i
    batch.set(db.doc('issues/' + issue), { number: i + 1, repositoryId: 'r', title: issue })
    batch.set(db.doc('notificationThreads/' + i.toString(16).padStart(64, '0')), {
      recipientId: 'm',
      repositoryId: 'r',
      issueId: issue,
      occurredAt: 1,
      version: 1,
      read: false,
      saved: false,
      done: false,
      subscribed: true,
    })
  }
  await batch.commit()
  const inbox = firestoreInbox(db, 'm')
  const summary = await inbox.read({ overview: 'repositories' })
  assert.deepEqual(summary.repositories, [
    { repositoryId: 'r', ownerId: 'm', repositoryName: 'r', count: 42 },
  ])
  const oldest = await inbox.read({ sort: 'oldest' })
  assert.equal(oldest.notices[0].issueId, 'i0')
  assert.equal(oldest.notices.length, 40)
  assert.ok(oldest.nextCursor)
  assert.equal((await inbox.read({ sort: 'oldest', cursor: oldest.nextCursor })).notices.length, 2)
  assert.deepEqual(
    (await inbox.read({ term: '#1 i0' })).notices.map((notice) => notice.issueId),
    ['i0'],
  )
  assert.equal((await inbox.read({ view: 'subscriptions' })).notices.length, 40)
  const first = await inbox.read({ repositoryId: 'r' })
  assert.equal(first.notices.length, 40)
  assert.ok(first.nextCursor)
  const unread = await inbox.read({ unread: true })
  assert.equal(unread.notices.length, 40)
  assert.ok(unread.nextCursor)
  assert.equal((await inbox.read({ unread: true, cursor: unread.nextCursor })).notices.length, 2)
  // Move a not-yet-returned thread ahead of page one while traversing the snapshot.
  await db.doc('notificationThreads/' + '0'.repeat(64)).update({ occurredAt: 10 })
  const second = await inbox.read({ repositoryId: 'r', cursor: first.nextCursor })
  assert.equal(new Set([...first.notices, ...second.notices].map((n) => n.threadId)).size, 42)
  assert.equal(second.nextCursor, null)
  const ids = second.notices.map((n) => n.threadId)
  assert.equal(
    await firestoreInbox(db, 'other').set({ threadIds: ids, field: 'saved', value: true }),
    false,
  )
  assert.deepEqual(
    await Promise.all(
      (['saved', 'done'] as const).map((field) =>
        inbox.set({ threadIds: ids, field, value: true }),
      ),
    ),
    [true, true],
  )
  assert.equal((await inbox.read({ view: 'saved' })).notices.length, 2)
  for (const view of ['saved', 'done'] as const) {
    const { notices } = await inbox.read({ view, unread: true })
    assert.deepEqual(notices.map((n) => n.threadId).sort(), [...ids].sort())
    assert.ok(notices.every((n) => !n.read && n.done && n.saved))
  }
  assert.deepEqual((await inbox.read({ overview: 'repositories' })).repositories, [
    { repositoryId: 'r', ownerId: 'm', repositoryName: 'r', count: 40 },
  ])
  await db.doc('issues/' + second.notices[0].issueId).delete()
  assert.equal(await inbox.set({ threadIds: ids, field: 'saved', value: false }), false)
  assert.equal((await inbox.read({ view: 'done' })).notices.length, 1)
})

void test('通知的庫提示必須與 Issue 的實際歸屬相符', async (t) => {
  const db = firestoreTest(t)
  const threadId = 'a'.repeat(64)
  await Promise.all([
    db.doc('repositories/visible').set({ ownerId: 'm', name: 'Visible' }),
    db.doc('repositories/private').set({ ownerId: 'someone-else', name: 'Private' }),
    db.doc('issues/i').set({ repositoryId: 'private', number: 1, title: 'Private' }),
    db.doc('notificationThreads/' + threadId).set({
      recipientId: 'm',
      repositoryId: 'visible',
      issueId: 'i',
      occurredAt: 1,
      version: 1,
      read: false,
      done: false,
    }),
  ])
  const inbox = firestoreInbox(db, 'm')
  assert.deepEqual(await inbox.read({ unread: true }), { notices: [], nextCursor: null })
  assert.deepEqual((await inbox.read({ overview: 'repositories' })).repositories, [])
  assert.equal(await inbox.set({ threadIds: [threadId], field: 'read', value: true }), false)
  assert.equal((await db.doc('notificationThreads/' + threadId).get()).get('read'), false)
})

void test('缺少來源庫的通知串不能更新，混合批次整批拒絕', async (t) => {
  const db = firestoreTest(t)
  const inbox = firestoreInbox(db, 'm')
  const valid = db.doc('notificationThreads/' + 'a'.repeat(64))
  const orphan = db.doc('notificationThreads/' + 'b'.repeat(64))
  const thread = {
    recipientId: 'm',
    issueId: 'i',
    occurredAt: 1,
    version: 1,
    read: false,
    saved: false,
    done: false,
  }
  await db
    .batch()
    .set(db.doc('repositories/r'), { ownerId: 'm', name: 'r' })
    .set(db.doc('issues/i'), { repositoryId: 'r', number: 1, title: 'issue' })
    .set(valid, { ...thread, repositoryId: 'r' })
    .set(orphan, thread)
    .commit()
  assert.deepEqual(
    (await inbox.read()).notices.map((row) => row.threadId),
    [valid.id],
  )
  assert.deepEqual(
    (await inbox.read({ overview: 'repositories' })).repositories?.map((row) => row.count),
    [1],
  )
  for (const threadIds of [[orphan.id], [valid.id, orphan.id]]) {
    assert.equal(await inbox.set({ threadIds, field: 'saved', value: true }), false)
    assert.deepEqual((await valid.get()).data(), { ...thread, repositoryId: 'r' })
    assert.deepEqual((await orphan.get()).data(), thread)
  }
})

void test('追蹤清單略過無效文件，保留沒有新政策欄位的舊訂閱', async (t) => {
  const db = firestoreTest(t)
  const batch = db.batch().set(db.doc('repositories/r'), { ownerId: 'm', name: 'r' })
  for (let i = 0; i < 20; i++)
    batch.set(
      db.doc('repositorySubscriptions/bad' + i),
      i % 2 ? { subject: 'm', since: 1 } : { subject: 'm', repositoryId: 'r' },
    )
  await batch
    .set(db.doc('repositorySubscriptions/legacy'), { subject: 'm', repositoryId: 'r', since: 0 })
    .commit()
  assert.deepEqual((await firestoreInbox(db, 'm').read({ overview: 'watching' })).watching, [
    { repositoryId: 'r', ownerId: 'm', repositoryName: 'r', since: 0 },
  ])
})
