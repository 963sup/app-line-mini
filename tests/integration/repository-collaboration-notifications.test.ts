import { readCollaborationParticipantPage } from '../../src/bootstrap/operations/repository/collaboration.server.ts'
import { firestoreUnitOfWork } from '../../src/infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash, randomUUID } from 'node:crypto'
import { firestoreTest } from '../support/firestore.ts'
import { firestoreIssues } from '../../src/bootstrap/dependencies/repository/firestore/issue.server.ts'
import { firestoreDiscussions } from '../../src/bootstrap/dependencies/repository/firestore/discussions.server.ts'
import { firestoreVersionControl } from '../../src/bootstrap/dependencies/repository/firestore/version-control.server.ts'
import { firestoreInbox } from '../../src/bootstrap/dependencies/repository/firestore/inbox.server.ts'
import { repositorySubscription } from '../../src/bootstrap/dependencies/repository/firestore/repository-subscription.server.ts'
import { firestoreEventBus } from '../../src/infrastructure/messaging/event-bus/repository/repository-event-bus.server.ts'
import { repositoryEventSubscribers } from '../../src/bootstrap/events/repository-event-bus.server.ts'
import { manageVersionControl } from '../../src/contexts/repository/contracts/application.ts'
import type { VersionCommand } from '../../src/contexts/repository/contracts/application.ts'

void test('Issue collaboration, bounded Watch, stable recipient Thread and current authorization', async (t) => {
  const db = firestoreTest(t)
  const repositoryId = 'r',
    ownerId = 'owner'
  const repo = db.doc('repositories/r')
  const users = [
    'owner',
    'member',
    'watcher',
    'legacy',
    'outsider',
    ...Array.from({ length: 42 }, (_, i) => 'watch-' + i),
  ]
  await Promise.all(users.map((id) => db.doc('users/' + id).set({ displayName: id })))
  const roles = users
    .filter((id) => id !== ownerId && id !== 'outsider')
    .map((uid) => ({ uid, role: 'read' }))
  await repo.set({ ownerId, name: 'r', nameKey: 'r', archived: false, directRoles: roles })
  const bus = firestoreEventBus(db, repositoryEventSubscribers)
  const store = (subject: string) =>
    firestoreIssues(db).commands({ id: repositoryId, ownerId, ownerVersion: null, subject }, bus)
  const watch = (subject: string, change: Parameters<typeof repositorySubscription>[3]) =>
    repositorySubscription(db, subject, repositoryId, change)
  assert.equal((await watch('outsider', { mode: 'all' })).status, 'not-found')
  assert.equal((await watch('member', { mode: 'all' })).status, 'ok')
  assert.equal((await watch('watcher', { mode: 'custom', kinds: ['issue'] })).status, 'ok')
  assert.equal((await watch('legacy', true)).status, 'ok')
  // Source facts from both ordinary and caller-owned transactions use the same publisher.
  const issue = await store(ownerId).create('create', 'Work', 'Hello @{member} @{outsider}')
  assert.ok(issue)
  const notices = async (uid: string) => (await firestoreInbox(db, uid).read()).notices
  const [mentioned] = await notices('member')
  assert.equal(mentioned.reason, 'mention')
  assert.equal((await notices('watcher'))[0].reason, 'watch')
  assert.equal((await notices('watcher'))[0].resourceSubscribed, false)
  assert.equal((await notices('legacy')).length, 0)
  assert.equal((await notices('outsider')).length, 0)
  assert.equal((await notices('owner')).length, 0)
  assert.equal(
    (await firestoreInbox(db, 'watcher').read({ view: 'subscriptions' })).notices.length,
    0,
  )
  assert.equal(await store(ownerId).create('create', 'Different'), undefined)
  assert.ok(
    await firestoreInbox(db, 'member').set({
      threadIds: [mentioned.threadId],
      field: 'read',
      value: true,
    }),
  )
  assert.ok(await store(ownerId).create('create', 'Work', 'Hello @{member} @{outsider}'))
  assert.equal((await notices('member'))[0].read, true)
  assert.equal((await repo.collection('events').where('type', '==', 'issue.created').get()).size, 1)
  // Watch-only does not implicitly subscribe to resource.
  await watch('watcher', { mode: 'participating' })
  const old = (await notices('watcher'))[0].occurredAt
  assert.ok(await store('member').comment(issue.id, 'c1', 'First comment'))
  assert.equal((await notices('owner'))[0].reason, 'participation')
  assert.equal((await notices('watcher'))[0].occurredAt, old)
  assert.equal((await notices('member'))[0].read, true)
  assert.ok(await store(ownerId).comment(issue.id, 'c2', 'Reply @{member}'))
  assert.equal((await notices('member'))[0].threadId, mentioned.threadId)
  assert.equal((await notices('member'))[0].reason, 'mention')
  assert.ok(
    await firestoreInbox(db, 'member').set({
      threadIds: [mentioned.threadId],
      field: 'read',
      value: true,
    }),
  )
  assert.ok(await store(ownerId).comment(issue.id, 'c2', 'Reply @{member}'))
  assert.equal((await notices('member'))[0].read, true)
  assert.equal(
    (await repo.collection('events').where('type', '==', 'issue.commented').get()).size,
    2,
  )
  // Reopen does not make another Issue, and legacy watches only receive closure.
  assert.ok(await store(ownerId).change(issue.id, 1, { action: 'close', reason: 'completed' }))
  assert.equal((await notices('legacy'))[0].reason, 'watch')
  const closedRevision = (
    await db
      .collection('notificationThreads')
      .doc((await notices('legacy'))[0].threadId)
      .get()
  ).get('collaborationRevision')
  assert.ok(await store(ownerId).change(issue.id, 2, { action: 'reopen' }))
  assert.equal(
    (
      await db
        .collection('notificationThreads')
        .doc((await notices('legacy'))[0].threadId)
        .get()
    ).get('collaborationRevision'),
    closedRevision,
  )
  assert.equal(
    (await repo.collection('events').where('type', '==', 'issue.reopened').get()).size,
    1,
  )
  // 42 Watch subscribers force multiple cursor pages. Start through the caller-owned create transaction.
  for (const user of users.filter((id) => id.startsWith('watch-')))
    assert.equal((await watch(user, { mode: 'all' })).status, 'ok')
  const newId = 'cross-create'
  assert.ok(
    await firestoreUnitOfWork(db).run((scope) =>
      firestoreIssues(db).create(
        scope,
        { id: repositoryId, ownerId, ownerVersion: null, subject: ownerId },
        newId,
        'Cross context',
      ),
    ),
  )
  const pending = db.collection('repositoryEventDeliveries')
  assert.ok((await pending.get()).size > 0)
  // Simulate consent withdrawal and access revocation before recovery, then retry each bounded page.
  await watch('watch-0', false)
  await repo.update({ directRoles: roles.filter((r) => r.uid !== 'watch-1') })
  // One bounded retry invocation drains the small queue, including continuation pages.
  assert.equal(await bus.retryPending(), 0)
  assert.equal((await pending.get()).size, 0)
  assert.equal(
    (await notices('watch-0')).some((n) => n.issueId === newId),
    false,
  )
  assert.equal(
    (await notices('watch-1')).some((n) => n.issueId === newId),
    false,
  )
  for (let i = 2; i < 42; i++)
    assert.equal((await notices('watch-' + i)).filter((n) => n.issueId === newId).length, 1)
  const latest = (await notices('watch-2')).find((n) => n.issueId === newId)!
  await firestoreInbox(db, 'watch-2').set({
    threadIds: [latest.threadId],
    field: 'read',
    value: true,
  })
  await bus.retryPending()
  assert.equal((await notices('watch-2')).find((n) => n.issueId === newId)?.read, true)
})

void test('Discussion and PR use same inbox with namespaced identity, review and revocation', async (t) => {
  const db = firestoreTest(t)
  const repositoryId = randomUUID(),
    ownerId = 'owner'
  const repo = db.doc('repositories/' + repositoryId)
  await Promise.all(
    ['owner', 'member', 'watcher'].map((id) => db.doc('users/' + id).set({ displayName: id })),
  )
  await repo.set({
    ownerId,
    name: 'r',
    nameKey: 'r',
    archived: false,
    directRoles: [
      { uid: 'member', role: 'write' },
      { uid: 'watcher', role: 'read' },
    ],
  })
  const bus = firestoreEventBus(db, repositoryEventSubscribers)
  assert.equal(
    (
      await repositorySubscription(db, 'watcher', repositoryId, {
        mode: 'custom',
        kinds: ['discussion', 'pull'],
      })
    ).status,
    'ok',
  )
  const scope = (subject: string) => ({ repositoryId, ownerId, ownerVersion: null, subject })
  const discussion = (subject: string) => firestoreDiscussions(db, scope(subject), bus).submit
  const categoryId = randomUUID(),
    discussionId = randomUUID(),
    commentId = randomUUID()
  assert.ok(
    await discussion(ownerId)({
      action: 'create-category',
      id: categoryId,
      name: 'Q&A',
      format: 'question',
    }),
  )
  assert.ok(
    await discussion(ownerId)({
      action: 'start',
      id: discussionId,
      categoryId,
      title: 'Question',
      body: 'Please @{member}',
    }),
  )
  const inbox = async (subject: string) => (await firestoreInbox(db, subject).read()).notices
  const first = (await inbox('member')).find((n) => n.resourceId === discussionId)!
  assert.equal(first.resourceKind, 'discussion')
  assert.equal(first.reason, 'mention')
  assert.ok(
    await discussion('member')({ action: 'comment', discussionId, id: commentId, body: 'Answer' }),
  )
  assert.equal(
    (await inbox(ownerId)).find((n) => n.resourceId === discussionId)?.reason,
    'participation',
  )
  assert.ok(await discussion(ownerId)({ action: 'answer', discussionId, commentId, version: 1 }))
  assert.equal(
    (await inbox('member')).find((n) => n.resourceId === discussionId)?.threadId,
    first.threadId,
  )
  type Intent = VersionCommand extends infer T
    ? T extends VersionCommand
      ? Omit<T, 'repositoryId' | 'ownerId' | 'subject' | 'requestId'>
      : never
    : never
  const send = (intent: Intent, subject = ownerId) => {
    const input = { ...scope(subject), requestId: randomUUID(), ...intent } as VersionCommand
    return manageVersionControl(
      subject,
      input,
      firestoreVersionControl(db, input, input.requestId, bus),
      {
        id: randomUUID(),
        at: Date.now(),
        fingerprint: createHash('sha256').update(JSON.stringify(input)).digest('hex'),
      },
    )
  }
  const init = await send({ action: 'initialize' })
  assert.ok(init.status === 'ok' && init.commitId)
  const head = init.commitId
  assert.equal(
    (
      await send({
        action: 'create-branch',
        name: 'draft',
        sourceBranch: 'main',
        expectedHeadCommitId: head,
      })
    ).status,
    'ok',
  )
  const pushed = await send({
    action: 'push',
    branch: 'draft',
    expectedHeadCommitId: head,
    resourceId: 'guide',
    content: 'draft',
    message: 'write',
  })
  assert.ok(pushed.status === 'ok' && pushed.commitId)
  const pull = await send({
    action: 'create-pull',
    baseBranch: 'main',
    expectedBaseCommitId: head,
    headRepositoryId: repositoryId,
    headOwnerId: ownerId,
    headBranch: 'draft',
    expectedHeadCommitId: pushed.commitId,
    title: 'Review me',
  })
  assert.equal(pull.status, 'ok')
  assert.equal(
    (await send({ action: 'request-review', number: 1, expectedRevision: 1, reviewerId: 'member' }))
      .status,
    'ok',
  )
  const review = (await inbox('member')).find((n) => n.resourceKind === 'pull')!
  assert.equal(review.reason, 'review')
  assert.equal(review.number, 1)
  assert.notEqual(review.threadId, first.threadId)
  assert.equal((await inbox('watcher')).filter((n) => n.resourceKind === 'pull').length, 1)
  assert.equal(
    (
      await send(
        {
          action: 'submit-review',
          number: 1,
          expectedRevision: 2,
          verdict: 'approved',
          body: 'OK',
        },
        'member',
      )
    ).status,
    'ok',
  )
  assert.equal(
    (await inbox(ownerId)).find((n) => n.resourceKind === 'pull')?.reason,
    'participation',
  )
  assert.equal(
    (await send({ action: 'comment-pull', number: 1, expectedRevision: 3, body: 'Thanks' })).status,
    'ok',
  )
  assert.equal((await send({ action: 'merge-pull', number: 1, expectedRevision: 4 })).status, 'ok')
  assert.equal(
    (await inbox('member')).find((n) => n.resourceKind === 'pull')?.threadId,
    review.threadId,
  )
  assert.ok(
    await firestoreInbox(db, 'member').set({
      threadIds: [review.threadId],
      field: 'saved',
      value: true,
    }),
  )
  await repo.update({ directRoles: [{ uid: 'watcher', role: 'read' }] })
  assert.equal((await inbox('member')).length, 0)
  assert.equal(
    await firestoreInbox(db, 'member').set({
      threadIds: [review.threadId],
      field: 'saved',
      value: false,
    }),
    false,
  )
  assert.deepEqual(
    (await firestoreInbox(db, 'member').read({ overview: 'repositories' })).repositories,
    [],
  )
})

void test('participant continuation tracks scanned comments even when every author is excluded', async (t) => {
  const db = firestoreTest(t)
  for (const kind of ['issue', 'discussion'] as const) {
    const source = db.collection(kind === 'issue' ? 'issues' : 'discussions').doc('source')
    const batch = db.batch()
    batch.set(source, { repositoryId: 'r' })
    for (let i = 0; i < 20; i++) {
      batch.set(source.collection('comments').doc(String(i).padStart(2, '0')), {
        authorId: 'excluded',
        createdAt: i % 2 ? 101 : 100,
        collaborationRevision: i % 2 ? 1 : 2,
      })
    }
    batch.set(source.collection('comments').doc('20'), { authorId: 'legacy', createdAt: 100 })
    batch.set(source.collection('comments').doc('21'), {
      authorId: 'prior',
      createdAt: 100,
      collaborationRevision: 1,
    })
    await batch.commit()
    const page = (repositoryId: string, after?: string) =>
      firestoreUnitOfWork(db).run((scope) =>
        readCollaborationParticipantPage(scope, kind, repositoryId, source.id, 100, 2, after),
      )
    assert.deepEqual(await page('r'), { recipients: [], next: '19' })
    assert.deepEqual(await page('r', '19'), { recipients: ['legacy', 'prior'] })
    assert.deepEqual(await page('other', '19'), { recipients: [] })
    if (kind === 'discussion') {
      await source.update({ announcementWithdrawnAt: 101 })
      assert.deepEqual(await page('r', '19'), { recipients: [] })
    }
  }
})
