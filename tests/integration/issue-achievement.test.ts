import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../support/firestore.ts'
import { firestoreIssues } from '../../src/contexts/repository/composition/persistence.server.ts'
import { repositoryEventBus } from '../../src/composition/repository-event-bus.server.ts'

test('並行完成 Issue、重開、重送與非完成理由都保留同一首枚徽章', async (t) => {
  const db = firestoreTest(t)
  const scope = { id: 'r', ownerId: 'owner', subject: 'owner', ownerVersion: null }
  const repo = db.doc('repositories/r')
  await repo.set({ ownerId: 'owner', archived: false })
  const store = firestoreIssues(db).commands(scope, repositoryEventBus(db))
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
})

test('成就消費失敗仍提交 Issue 與 Run，重啟後並行重送只授予一次', async (t) => {
  const db = firestoreTest(t)
  const { firestoreEventBus, recordIssueClosure } =
    await import('../../src/contexts/repository/composition/persistence.server.ts')
  const repo = db.doc('repositories/r')
  await repo.set({ ownerId: 'owner', archived: false })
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
      handle: (tx, event) => recordIssueClosure(db, tx, event),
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
  assert.equal((await repo.collection('events').get()).size, 1)
  assert.equal((await db.collection('repositoryEventDeliveries').get()).size, 1)
  const badge = db.doc('users/owner/achievements/first-completed-issue')
  assert.equal((await badge.get()).exists, false)
  const recovered = repositoryEventBus(db)
  assert.deepEqual(await Promise.all([recovered.retryPending(), recovered.retryPending()]), [0, 0])
  assert.equal((await badge.get()).exists, true)
  assert.equal((await db.collection('repositoryEventDeliveries').get()).size, 0)
  assert.equal((await repo.collection('actionRuns').get()).size, 1)
})
