import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../support/firestore.ts'
import { firestoreIssues } from '../../src/bootstrap/dependencies/repository/firestore/issue.server.ts'
import { repositoryEventSubscribers } from '../../src/bootstrap/events/repository-event-bus.server.ts'
import { firestoreEventBus } from '../../src/infrastructure/messaging/event-bus/repository/repository-event-bus.server.ts'
import { firestoreActionRuns } from '../../src/bootstrap/dependencies/repository/firestore/action-run.server.ts'
import { readActionRuns } from '../../src/contexts/repository/application/queries/actions/read-action-runs.ts'

void test('並行完成 Issue、重開、重送與非完成理由都保留同一首枚徽章', async (t) => {
  const db = firestoreTest(t)
  const scope = { id: 'r', ownerId: 'owner', subject: 'owner', ownerVersion: null }
  const repo = db.doc('repositories/r')
  await repo.set({ ownerId: 'owner', archived: false })
  await db.doc('users/owner').set({ displayName: 'Owner' })
  const store = firestoreIssues(db).commands(
    scope,
    firestoreEventBus(db, repositoryEventSubscribers),
  )
  const a = await store.create('a', 'A')
  const b = await store.create('b', 'B')
  assert.ok(a && b)
  const close = { action: 'close', reason: 'completed' } as const
  const badge = db.doc('users/owner/achievements/first-completed-issue')
  await store.change(a.id, 1, { action: 'close', reason: 'duplicate' })
  assert.equal((await badge.get()).exists, false)
  await store.change(a.id, 2, { action: 'reopen' })
  assert.ok(
    (await Promise.all([store.change(a.id, 3, close), store.change(b.id, 1, close)])).every(
      Boolean,
    ),
  )
  const first = (await badge.get()).data()
  assert.ok(first)
  assert.equal(await store.change(b.id, 1, close), undefined)
  await store.change(b.id, 2, { action: 'reopen' })
  await store.change(b.id, 3, close)
  assert.deepEqual((await badge.get()).data(), first)
  const runs = await repo.collection('actionRuns').get()
  assert.equal(runs.size, 4)
  assert.ok(runs.docs.every((doc) => doc.get('result') === 'recorded'))
  const load = firestoreActionRuns(db)
  const list = { ownerId: 'owner', repositoryId: 'r', runId: null }
  assert.deepEqual(await readActionRuns('owner', list, load), { status: 'ok', runs: [] })
  assert.deepEqual(await readActionRuns('owner', { ...list, ownerId: 'wrong' }, load), {
    status: 'not-found',
  })
  await db.doc('repositories/other').set({ ownerId: 'owner', archived: false })
  assert.deepEqual(
    await load('owner', {
      ownerId: 'owner',
      repositoryId: 'other',
      runId: runs.docs[0].id,
      workflows: [runs.docs[0].get('workflow')],
    }),
    [],
  )
  assert.deepEqual(await readActionRuns('visitor', list, load), { status: 'not-found' })
  assert.deepEqual(await readActionRuns('owner', { ...list, runId: runs.docs[0].id }, load), {
    status: 'not-found',
  })
})

void test('成就消費失敗仍提交 Issue 與 Run，重啟後並行重送只授予一次', async (t) => {
  const db = firestoreTest(t)
  const { recordRepositoryClosureAction } =
    await import('../../src/bootstrap/operations/repository/collaboration.server.ts')
  const repo = db.doc('repositories/r')
  await repo.set({ ownerId: 'owner', archived: false })
  await db.doc('users/owner').set({ displayName: 'Owner' })
  const bus = firestoreEventBus(db, [
    {
      name: 'account-achievements',
      type: 'issue.closed',
      handle() {
        throw new Error('injected subscriber outage')
      },
    },
    {
      name: 'repository-actions',
      type: 'issue.closed',
      handle: recordRepositoryClosureAction,
    },
  ])
  const store = firestoreIssues(db).commands(
    { id: 'r', ownerId: 'owner', ownerVersion: null, subject: 'owner' },
    bus,
  )
  const issue = await store.create('a', 'A')
  assert.ok(issue)
  assert.equal(
    (await store.change(issue.id, 1, { action: 'close', reason: 'completed' }))?.closeReason,
    'completed',
  )
  assert.equal((await repo.collection('actionRuns').get()).size, 1)
  assert.deepEqual(
    (await repo.collection('events').get()).docs
      .map((doc) => doc.get('type'))
      .sort((left, right) => (left < right ? -1 : left > right ? 1 : 0)),
    ['issue.closed', 'issue.created'],
  )
  assert.equal((await db.collection('repositoryEventDeliveries').get()).size, 1)
  const badge = db.doc('users/owner/achievements/first-completed-issue')
  assert.equal((await badge.get()).exists, false)
  const recovered = firestoreEventBus(db, repositoryEventSubscribers)
  assert.deepEqual(await Promise.all([recovered.retryPending(), recovered.retryPending()]), [0, 0])
  assert.equal((await badge.get()).exists, true)
  assert.equal((await db.collection('repositoryEventDeliveries').get()).size, 0)
  assert.equal((await repo.collection('actionRuns').get()).size, 1)

  const pendingIssue = await store.create('b', 'B')
  assert.ok(pendingIssue)
  const former = db.doc('users/former')
  await former.set({ displayName: 'Former collaborator' })
  await repo.update({ directRoles: [{ uid: former.id, role: 'triage' }] })
  const collaborator = firestoreIssues(db).commands(
    { id: 'r', ownerId: 'owner', ownerVersion: null, subject: former.id },
    bus,
  )
  assert.ok(await collaborator.change(pendingIssue.id, 1, { action: 'close', reason: 'completed' }))
  await former.delete()
  assert.equal(await recovered.retryPending(), 0)
  assert.equal((await former.collection('achievements').doc(badge.id).get()).exists, false)
  assert.equal((await db.collection('repositoryEventDeliveries').get()).empty, true)
  assert.equal((await repo.collection('actionRuns').get()).size, 2)
})

void test('事件重送每次最多四十筆，前頁失敗不阻塞末頁，下一輪仍能補送', async (t) => {
  const db = firestoreTest(t)
  const batch = db.batch()
  const pending = db.collection('repositoryEventDeliveries')
  for (let i = 0; i < 41; i++) {
    const id = String(i).padStart(2, '0')
    batch.create(db.doc('repositories/r/events/' + id), {
      type: 'issue.closed',
      id,
      repositoryId: 'r',
    })
    batch.create(pending.doc(id), { subscriber: 'test', repositoryId: 'r', eventId: id })
  }
  await batch.commit()
  const log = t.mock.method(console, 'error', () => {})
  let unavailable = true
  const bus = firestoreEventBus(db, [
    {
      name: 'test',
      type: 'issue.closed',
      handle(_scope, event) {
        return Promise.try(() => {
          if (unavailable && event.id === '00') throw Error('injected outage')
        })
      },
    },
  ])
  assert.equal(await bus.retryPending(), 1)
  assert.equal(log.mock.callCount(), 1)
  const [label, attemptId] = log.mock.calls[0].arguments
  assert.equal(label, 'Repository event delivery failed')
  assert.match(attemptId, /^[0-9a-f-]{36}$/)
  assert.deepEqual(log.mock.calls[0].arguments, [label, attemptId])
  assert.deepEqual(
    (await pending.get()).docs.map((doc) => doc.id),
    ['00', '40'],
  )
  assert.equal(await bus.retryPending(), 0)
  assert.deepEqual(
    (await pending.get()).docs.map((doc) => doc.id),
    ['00'],
  )
  unavailable = false
  assert.equal(await bus.retryPending(), 0)
  assert.equal((await pending.get()).empty, true)
})
