import { receiveIssueAssignment } from '../../src/bootstrap/operations/repository/receive-issue-assignment.server.ts'
import { stableTupleKey } from '../../src/infrastructure/persistence/firestore/stable-tuple-key.server.ts'
import { firestoreUnitOfWork } from '../../src/infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import { repositoryEventSubscribers } from '../../src/bootstrap/events/repository-event-bus.server.ts'
import { firestoreEventBus } from '../../src/infrastructure/messaging/event-bus/repository/repository-event-bus.server.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { firestoreTest } from '../support/firestore.ts'
import { firestoreIssues } from '../../src/bootstrap/dependencies/repository/firestore/issue.server.ts'
import { firestoreInbox } from '../../src/bootstrap/dependencies/repository/firestore/inbox.server.ts'
import { firestoreInbox as sourceInbox } from '../../src/infrastructure/persistence/repository/firestore/inbox.server.ts'
import {
  readRepositorySummary,
  readVisibleCollaborationSource,
  readVisibleIssueSources,
} from '../../src/bootstrap/operations/repository/collaboration.server.ts'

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
  // A continuation belongs to its original viewer, filters and sort order.
  await assert.rejects(
    inbox.read({ repositoryId: 'r', sort: 'oldest', cursor: first.nextCursor }),
    /Invalid inbox cursor/,
  )
  await assert.rejects(inbox.read({ cursor: first.nextCursor }), /Invalid inbox cursor/)
  await assert.rejects(
    inbox.read({ repositoryId: 'r', unread: true, cursor: first.nextCursor }),
    /Invalid inbox cursor/,
  )
  await assert.rejects(
    inbox.read({ repositoryId: 'r', term: 'i', cursor: first.nextCursor }),
    /Invalid inbox cursor/,
  )
  await assert.rejects(
    inbox.read({ repositoryId: 'r', view: 'saved', cursor: first.nextCursor }),
    /Invalid inbox cursor/,
  )
  await assert.rejects(
    inbox.read({ overview: 'repositories', cursor: first.nextCursor }),
    /Invalid inbox cursor/,
  )
  await assert.rejects(
    firestoreInbox(db, 'other').read({ repositoryId: 'r', cursor: first.nextCursor }),
    /Invalid inbox cursor/,
  )
  const equivalent = await inbox.read({
    repositoryId: 'r',
    view: 'inbox',
    unread: false,
    sort: 'newest',
    term: '',
    cursor: first.nextCursor,
  })
  assert.equal(equivalent.notices.length, 2)
  const search = await inbox.read({ term: 'i' })
  assert.ok(search.nextCursor)
  assert.equal((await inbox.read({ term: 'I', cursor: search.nextCursor })).notices.length, 2)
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

void test('訂閱候選先排除 Watch-only 串，保留舊訂閱、分頁及來源驗權', async (t) => {
  const db = firestoreTest(t)
  const subject = 'm'
  const batch = db.batch().set(db.doc('repositories/r'), { ownerId: subject, name: 'r' })
  for (let i = 0; i < 84; i++) {
    const id = 'i' + i
    batch.set(db.doc('issues/' + id), { repositoryId: 'r', number: i + 1, title: id })
    batch.set(db.doc('notificationThreads/' + i.toString(16).padStart(64, '0')), {
      recipientId: subject,
      repositoryId: 'r',
      issueId: id,
      occurredAt: i,
      version: 1,
      read: false,
      saved: false,
      done: false,
      subscribed: true,
      ...(i === 0 ? {} : { resourceSubscribed: i === 1 }),
    })
  }
  batch.set(db.doc('notificationThreads/' + 'f'.repeat(64)), {
    recipientId: subject,
    repositoryId: 'r',
    resourceKind: 'discussion',
    resourceId: 'd',
    occurredAt: 100,
    version: 1,
    read: false,
    saved: false,
    done: false,
    subscribed: true,
    resourceSubscribed: false,
  })
  await batch.commit()
  const issueReads: Array<string> = []
  let sourceCalls = 0
  let otherReads = 0
  const inbox = sourceInbox(
    readRepositorySummary,
    async (scope, selection, viewer, projection) => {
      sourceCalls++
      if ('byRepository' in selection)
        for (const ids of selection.byRepository.values()) issueReads.push(...ids)
      else issueReads.push(...selection)
      return readVisibleIssueSources(scope, selection, viewer, projection)
    },
    async (...args) => {
      otherReads++
      return readVisibleCollaborationSource(...args)
    },
    db,
    subject,
  )
  const page = await inbox.read({ view: 'subscriptions' })
  assert.deepEqual(
    page.notices.map((row) => row.issueId),
    ['i1', 'i0'],
  )
  assert.equal(page.nextCursor, null)
  console.log('subscription list', { issueCandidates: issueReads.length, sourceCalls, otherReads })
  assert.deepEqual(issueReads.sort(), ['i0', 'i1'])
  assert.equal(otherReads, 0)
  assert.equal(sourceCalls, 1)
  issueReads.length = 0
  sourceCalls = 0
  const summary = await inbox.read({ overview: 'subscriptions' })
  assert.deepEqual(summary.repositories, [
    { ownerId: subject, repositoryId: 'r', repositoryName: 'r', count: 2 },
  ])
  console.log('subscription summary', {
    issueCandidates: issueReads.length,
    sourceCalls,
    otherReads,
  })
  assert.deepEqual(issueReads.sort(), ['i0', 'i1'])
  assert.equal(otherReads, 0)
  assert.equal(sourceCalls, 1)
  const ordinary = await inbox.read()
  assert.equal(ordinary.notices.length, 40)
  assert.ok(ordinary.notices.some((row) => row.resourceSubscribed === false))
  await db.doc('repositories/r').set({ ownerId: 'other', name: 'r', visibility: 'private' })
  assert.deepEqual((await inbox.read({ view: 'subscriptions' })).notices, [])
  assert.deepEqual((await inbox.read({ overview: 'subscriptions' })).repositories, [])
})

void test('總覽完整讀取：同一交易快照、500 候選完整交付、溢位明確拒絕', async (t) => {
  const db = firestoreTest(t)
  const subject = 'm'
  const first = db.batch().set(db.doc('repositories/r'), { ownerId: subject, name: 'r' })
  for (let i = 0; i < 101; i++) {
    first.set(db.doc('issues/i' + i), { repositoryId: 'r', number: i + 1, title: 'i' + i })
    first.set(db.doc('notificationThreads/' + i.toString(16).padStart(64, '0')), {
      recipientId: subject,
      repositoryId: 'r',
      issueId: 'i' + i,
      done: false,
      subscribed: true,
      resourceSubscribed: true,
    })
  }
  first.set(db.doc('repositorySubscriptions/valid'), { subject, repositoryId: 'r', since: 0 })
  await first.commit()
  const scopes = new Set<unknown>()
  let sourceCandidates = 0
  let watchCalls = 0
  const inbox = sourceInbox(
    async (...args) => {
      watchCalls++
      return readRepositorySummary(...args)
    },
    async (scope, selection, viewer, projection) => {
      scopes.add(scope)
      sourceCandidates +=
        'byRepository' in selection
          ? [...selection.byRepository.values()].flat().length
          : selection.length
      return readVisibleIssueSources(scope, selection, viewer, projection)
    },
    readVisibleCollaborationSource,
    db,
    subject,
  )
  for (const overview of ['repositories', 'subscriptions'] as const) {
    scopes.clear()
    sourceCandidates = 0
    const summary = await inbox.read({ overview })
    assert.deepEqual(summary.repositories, [
      { ownerId: subject, repositoryId: 'r', repositoryName: 'r', count: 101 },
    ])
    console.log('overview', overview, { scopes: scopes.size, sourceCandidates })
    assert.equal(scopes.size, 1)
  }
  // Fill the candidate budget with malformed rows that must not become visible.
  const fill = db.batch()
  for (let i = 101; i < 500; i++) {
    fill.set(db.doc('notificationThreads/' + i.toString(16).padStart(64, '0')), {
      recipientId: subject,
      done: false,
      subscribed: true,
    })
  }
  await fill.commit()
  const watchFill = db.batch()
  for (let i = 0; i < 499; i++)
    watchFill.set(db.doc('repositorySubscriptions/bad-' + i), { subject, since: 0 })
  await watchFill.commit()
  assert.equal((await inbox.read({ overview: 'repositories' })).repositories?.[0].count, 101)
  assert.equal((await inbox.read({ overview: 'subscriptions' })).repositories?.[0].count, 101)
  assert.deepEqual((await inbox.read({ overview: 'watching' })).watching, [
    { ownerId: subject, repositoryId: 'r', repositoryName: 'r', since: 0 },
  ])
  await db
    .batch()
    .set(db.doc('notificationThreads/' + 'f'.repeat(64)), {
      recipientId: subject,
      done: false,
      subscribed: true,
    })
    .set(db.doc('repositorySubscriptions/overflow'), { subject, since: 0 })
    .commit()
  sourceCandidates = 0
  watchCalls = 0
  for (const overview of ['repositories', 'subscriptions', 'watching'] as const)
    await assert.rejects(inbox.read({ overview }), /exceeds complete read capacity/)
  assert.equal(sourceCandidates, 0)
  assert.equal(watchCalls, 0)
})

void test('稀疏分頁有界：空頁可續讀，保留排序、快照及來源資格', async (t) => {
  const db = firestoreTest(t)
  const subject = 'm'
  await db.doc('repositories/r').set({ ownerId: subject, name: 'r' })
  const threadId = (i: number) => i.toString(16).padStart(64, '0')
  for (let offset = 0; offset < 330; offset += 200) {
    const batch = db.batch()
    for (let i = offset; i < Math.min(offset + 200, 330); i++) {
      const issueId = 'i' + i
      const title = i >= 328 ? 'needle dense' : i < 40 ? 'dense' : 'other'
      batch.set(db.doc('issues/' + issueId), { repositoryId: 'r', number: i + 1, title })
      batch.set(db.doc('notificationThreads/' + threadId(i)), {
        recipientId: subject,
        repositoryId: 'r',
        issueId,
        occurredAt: i,
        version: 1,
        read: false,
        saved: false,
        done: false,
        subscribed: true,
      })
    }
    await batch.commit()
  }
  let calls = 0,
    candidates = 0
  const inbox = sourceInbox(
    readRepositorySummary,
    async (scope, selection, viewer, projection) => {
      calls++
      candidates +=
        'byRepository' in selection
          ? [...selection.byRepository.values()].flat().length
          : selection.length
      return readVisibleIssueSources(scope, selection, viewer, projection)
    },
    readVisibleCollaborationSource,
    db,
    subject,
  )
  const filter = { term: 'needle', sort: 'oldest' as const }
  const empty = await inbox.read(filter)
  console.log('sparse first page', { calls, candidates, rows: empty.notices.length })
  assert.equal(calls, 8)
  assert.equal(candidates, 328)
  assert.deepEqual(empty.notices, [])
  assert.ok(empty.nextCursor)
  assert.equal(empty.nextCursor.id, threadId(327))
  const dense = await inbox.read({ ...filter, term: 'dense' })
  assert.equal(dense.notices.length, 40)
  assert.ok(dense.nextCursor)
  assert.equal(dense.nextCursor.id, threadId(327))
  const denseEnd = await inbox.read({ ...filter, term: 'dense', cursor: dense.nextCursor })
  assert.deepEqual(
    denseEnd.notices.map((n) => n.threadId),
    [threadId(328), threadId(329)],
  )
  assert.equal(denseEnd.nextCursor, null)
  // Move an unreturned thread before the old cursor; continuation retains its snapshot.
  await db.doc('notificationThreads/' + threadId(329)).update({ occurredAt: 0 })
  const end = await inbox.read({ ...filter, cursor: empty.nextCursor })
  assert.deepEqual(
    end.notices.map((n) => n.threadId),
    [threadId(328), threadId(329)],
  )
  assert.equal(end.nextCursor, null)
  const newest = await inbox.read({ term: 'dense', sort: 'newest' })
  assert.equal(newest.notices.length, 40)
  assert.ok(newest.nextCursor)
  const newestEnd = await inbox.read({ term: 'dense', sort: 'newest', cursor: newest.nextCursor })
  assert.equal(newestEnd.notices.length, 2)
  assert.equal(new Set([...newest.notices, ...newestEnd.notices].map((n) => n.threadId)).size, 42)
  assert.equal(newestEnd.nextCursor, null)
  // A trailing hidden run cannot place its Thread ID or event time in a public cursor.
  const hidden = db.batch()
  hidden.set(db.doc('repositories/hidden'), {
    ownerId: 'other',
    name: 'hidden',
    visibility: 'private',
  })
  hidden.update(db.doc('notificationThreads/' + threadId(329)), { occurredAt: 329 })
  for (let i = 300; i < 328; i++) {
    hidden.update(db.doc('issues/i' + i), { repositoryId: 'hidden' })
    hidden.update(db.doc('notificationThreads/' + threadId(i)), { repositoryId: 'hidden' })
  }
  await hidden.commit()
  const mixed = await inbox.read(filter)
  assert.deepEqual(mixed.notices, [])
  assert.ok(mixed.nextCursor)
  assert.equal(mixed.nextCursor.id, threadId(299))
  assert.equal(mixed.nextCursor.occurredAt, 299)
  const mixedEnd = await inbox.read({ ...filter, cursor: mixed.nextCursor })
  assert.deepEqual(
    mixedEnd.notices.map((n) => n.threadId),
    [threadId(328), threadId(329)],
  )
  assert.equal(mixedEnd.nextCursor, null)
  await db.doc('repositories/r').set({ ownerId: 'other', name: 'r', visibility: 'private' })
  calls = 0
  await assert.rejects(inbox.read(filter), /safe continuation capacity/)
  assert.equal(calls, 8)
  // A previous cursor never bypasses current source authorization.
  assert.deepEqual((await inbox.read({ ...filter, cursor: empty.nextCursor })).notices, [])
})

void test('指派通知比對來源版本、收件者與發生時間，拒絕時不新增通知串', async (t) => {
  const db = firestoreTest(t)
  const work = firestoreUnitOfWork(db)
  const event = {
    type: 'issue.assigned' as const,
    id: stableTupleKey(['i', '2', 'u']),
    issueId: 'i',
    repositoryId: 'r',
    version: 2,
    recipientId: 'u',
    occurredAt: 100,
  }
  const source = db.collection('issueAssignments').doc(event.id)
  const threads = db.collection('notificationThreads')
  await Promise.all([
    db.doc('users/u').set({ displayName: 'u' }),
    db.doc('repositories/r').set({ ownerId: 'u', name: 'r' }),
    db
      .doc('issues/i')
      .set({ repositoryId: 'r', number: 1, version: 2, title: 'source', assigneeId: 'u' }),
  ])
  const consume = () => work.run((scope) => receiveIssueAssignment(scope, event))
  await consume()
  assert.equal((await threads.get()).empty, true)
  for (const mismatch of [
    { version: 3 },
    { recipientId: 'other' },
    { issueId: 'other' },
    { occurredAt: 99 },
  ]) {
    await source.set({ ...event, ...mismatch })
    await consume()
    assert.equal((await threads.get()).empty, true)
  }
  await source.set(event)
  await work.run((scope) => receiveIssueAssignment(scope, { ...event, repositoryId: 'other' }))
  assert.equal((await threads.get()).empty, true)
  await consume()
  await consume()
  const rows = await threads.get()
  assert.equal(rows.size, 1)
  assert.equal(rows.docs[0].get('version'), 2)
  assert.equal(rows.docs[0].get('occurredAt'), 100)
})
