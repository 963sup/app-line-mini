import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../support/firestore.ts'
import { firestoreIssues } from '../../src/bootstrap/dependencies/repository/firestore/issue.server.ts'
import { firestoreInbox } from '../../src/bootstrap/dependencies/repository/firestore/inbox.server.ts'
import { firestoreEventBus } from '../../src/infrastructure/messaging/event-bus/repository/repository-event-bus.server.ts'
import { repositoryEventSubscribers } from '../../src/bootstrap/events/repository-event-bus.server.ts'
import { firestoreUnitOfWork } from '../../src/infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import { editIssue } from '../../src/contexts/repository/contracts/application.ts'

void test('Issue edit commits independent revision and source fact, mention retries and current authorization', async (t) => {
  const db = firestoreTest(t)
  const repository = db.doc('repositories/r')
  await Promise.all([
    db.doc('users/owner').set({ displayName: 'Owner' }),
    db.doc('users/m').set({ displayName: 'Member' }),
    db.doc('users/n').set({ displayName: 'Second' }),
    db.doc('users/outsider').set({ displayName: 'Outsider' }),
    repository.set({
      ownerId: 'owner',
      name: 'test',
      archived: false,
      directRoles: [
        { uid: 'm', role: 'read' },
        { uid: 'n', role: 'read' },
      ],
    }),
  ])
  const source = firestoreIssues(db)
  const realBus = firestoreEventBus(db, repositoryEventSubscribers)
  const failedBus = firestoreEventBus(db, [
    {
      name: 'notification-issue-mention',
      type: 'issue.edited',
      handle() {
        throw Error('injected mention consumer outage')
      },
    },
  ])
  const owner = { id: 'r', ownerId: 'owner', ownerVersion: null, subject: 'owner' }
  const store = source.commands(owner, realBus)
  const issue = await store.create('create-1', 'Original', 'Old content')
  assert.ok(issue)
  const deps = {
    unitOfWork: firestoreUnitOfWork(db),
    events: failedBus,
    reportDeliveryError: (error: unknown) => assert.fail(String(error)),
    read: source.readEdit,
    mentions: source.editMentions,
    save: source.saveEdit,
  }
  const target = {
    subject: 'owner',
    ownerId: 'owner',
    repositoryId: 'r',
    issueNumber: issue.number,
  }
  const command = {
    action: 'edit',
    title: 'Revised',
    body: 'New @{m} @{m} @{n} @{owner} @{outsider}',
    expectedContentRevision: 1,
  } as const
  // A reader who did not create the Issue cannot edit it, and wrong owner is not a source.
  assert.equal(
    (await editIssue(deps, { ...target, subject: 'm' }, command, 100)).status,
    'forbidden',
  )
  assert.equal(
    (await editIssue(deps, { ...target, ownerId: 'wrong' }, command, 100)).status,
    'not-found',
  )
  assert.equal(
    (await editIssue(deps, target, { ...command, title: 'Original', body: 'Old content' }, 100))
      .status,
    'ok',
  )
  assert.deepEqual(
    (await repository.collection('events').get()).docs.map((doc) => doc.get('type')),
    ['issue.created'],
  )
  const edited = await editIssue(deps, target, command, 100)
  assert.equal(edited.status, 'ok')
  assert.equal((await db.doc('issues/' + issue.id).get()).get('contentRevision'), 2)
  assert.equal((await db.doc('issues/' + issue.id).get()).get('version'), 1)
  assert.equal(
    (await db.doc('issues/' + issue.id + '/contentRevisions/1').get()).get('title'),
    'Original',
  )
  const facts = await repository.collection('events').where('type', '==', 'issue.edited').get()
  assert.equal(facts.size, 1)
  assert.deepEqual(facts.docs[0].get('newMentionedUserIds'), ['m', 'n', 'owner'])
  assert.equal(facts.docs[0].get('body'), undefined)
  assert.equal((await db.collection('repositoryEventDeliveries').get()).size, 1)
  assert.equal((await firestoreInbox(db, 'm').read()).notices.length, 0)
  assert.equal((await editIssue(deps, target, command, 101)).status, 'conflict')
  assert.equal((await repository.collection('events').get()).size, 2)
  const duplicate = await store.create('create-1', 'Original', 'Old content')
  assert.deepEqual(duplicate, issue)
  assert.equal(
    (await repository.collection('events').where('type', '==', 'issue.created').get()).size,
    1,
  )
  assert.equal(await store.create('create-1', 'Revised', command.body), undefined)
  assert.equal((await db.doc('issues/' + issue.id).get()).get('title'), 'Revised')
  // Independently ordered assignment gets through before the older mention is recovered.
  assert.ok(await store.change(issue.id, 1, { action: 'assign', assigneeId: 'm' }))
  const before = (await firestoreInbox(db, 'm').read()).notices[0]
  assert.equal(before.version, 2)
  await firestoreInbox(db, 'm').set({ threadIds: [before.threadId], field: 'read', value: true })
  await firestoreInbox(db, 'm').set({ threadIds: [before.threadId], field: 'saved', value: true })
  // Revoke one recipient after publication but before recovery.
  await repository.update({ directRoles: [{ uid: 'm', role: 'read' }] })
  assert.deepEqual(await Promise.all([realBus.retryPending(), realBus.retryPending()]), [0, 0])
  const [notice] = (await firestoreInbox(db, 'm').read()).notices
  assert.equal(notice.threadId, before.threadId)
  assert.equal(notice.version, 2)
  assert.equal(notice.occurredAt, before.occurredAt)
  assert.equal(notice.read, false)
  assert.equal(notice.saved, true)
  assert.equal(
    (await db.doc('notificationThreads/' + notice.threadId).get()).get('mentionRevision'),
    2,
  )
  assert.equal((await firestoreInbox(db, 'n').read()).notices.length, 0)
  assert.equal((await firestoreInbox(db, 'owner').read()).notices.length, 0)
  assert.equal((await db.collection('repositoryEventDeliveries').get()).size, 0)
  await firestoreInbox(db, 'm').set({ threadIds: [notice.threadId], field: 'read', value: true })
  await realBus.retryPending()
  assert.equal((await firestoreInbox(db, 'm').read()).notices[0].read, true)
  // Source state and staged history roll back if publish fails.
  const broken = {
    ...deps,
    events: {
      ...realBus,
      publish() {
        throw Error('failed publication')
      },
    },
  }
  await assert.rejects(
    editIssue(broken, target, { ...command, expectedContentRevision: 2, title: 'Rollback' }, 102),
  )
  assert.equal((await db.doc('issues/' + issue.id).get()).get('title'), 'Revised')
  assert.equal((await db.doc('issues/' + issue.id + '/contentRevisions/2').get()).exists, false)
  // Two concurrent content changes from same revision cannot both commit.
  const nextDeps = { ...deps, events: realBus }
  const results = await Promise.all(
    ['A', 'B'].map((title) =>
      editIssue(nextDeps, target, { ...command, expectedContentRevision: 2, title }, 103),
    ),
  )
  assert.deepEqual(
    results.map((r) => r.status).sort((left, right) => (left < right ? -1 : left > right ? 1 : 0)),
    ['conflict', 'ok'],
  )
  const detail = (await source.list(owner, issue.number))[0]
  assert.equal(detail.contentRevision, 3)
  assert.equal(detail.version, 2)
  assert.equal(detail.contentHistory?.length, 2)
  assert.equal(detail.canEditContent, true)
  assert.equal(
    (await source.list({ ...owner, subject: 'm' }, issue.number))[0].canEditContent,
    false,
  )
  assert.equal(detail.timelineEvents?.filter((e) => e.type === 'issue.edited').length, 2)
  const another = await store.create('create-2', 'Another')
  assert.ok(another)
  let reported = false
  const deliveryUnavailable = {
    ...nextDeps,
    events: {
      ...realBus,
      dispatch: () => {
        return Promise.reject(Error('drain unavailable'))
      },
    },
    reportDeliveryError: () => {
      reported = true
    },
  }
  const newTarget = { ...target, issueNumber: another.number }
  assert.equal(
    (
      await editIssue(
        deliveryUnavailable,
        newTarget,
        {
          action: 'edit',
          expectedContentRevision: 1,
          title: 'Another',
          body: 'First mention @{m}',
        },
        200,
      )
    ).status,
    'ok',
  )
  assert.equal(reported, true)
  assert.deepEqual(
    (await db.collection('repositoryEventDeliveries').get()).docs
      .map((doc) => doc.get('subscriber'))
      .sort((left, right) => (left < right ? -1 : left > right ? 1 : 0)),
    ['notification-collaboration-issue.edited', 'notification-issue-mention'],
  )
  assert.equal(await realBus.retryPending(), 0)
  const firstMention = (await firestoreInbox(db, 'm').read()).notices.find(
    (n) => n.issueId === another.id,
  )
  assert.equal(firstMention?.reason, 'mention')
  assert.equal(firstMention.version, 0)
  const created = await store.create('mentions', 'Created', 'Hello @{m}')
  assert.ok(created)
  assert.deepEqual(created.mentionedUserIds, ['m'])
  assert.ok(await store.comment(created.id, 'comment', 'Later @{owner}'))
  assert.deepEqual(await store.create('mentions', 'Created', 'Hello @{m}'), created)
  await repository.update({ archived: true })
  assert.equal(
    (await editIssue(nextDeps, target, { ...command, expectedContentRevision: 3 }, 104)).status,
    'conflict',
  )
  await repository.update({ directRoles: [] })
  assert.equal((await firestoreInbox(db, 'm').read()).notices.length, 0)
})
