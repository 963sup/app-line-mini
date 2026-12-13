import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreRepositories } from '../../src/bootstrap/dependencies/repository/firestore/repository.server.ts'
import { activityAccess } from '../../src/contexts/repository/contracts/application.ts'
import { firestoreTest } from '../support/firestore.ts'
import { activity } from '../../src/infrastructure/persistence/repository/firestore/activity.server.ts'
import { firestoreEventBus } from '../../src/infrastructure/messaging/event-bus/repository/repository-event-bus.server.ts'
import { firestoreTransaction } from '../../src/infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'

test('活動交易原子記錄事件，拒絕並行、過期操作與撤權後讀取', async (t) => {
  const db = firestoreTest(t)
  const scope = { ownerId: 'organization:sample', repositoryId: 'repo' }
  let archived = false
  let allowed = true
  const bus = firestoreEventBus(db, [
    {
      name: 'test-checkout',
      type: 'activity.checked-out',
      handle(delivery, event) {
        const { db, transaction } = firestoreTransaction(delivery)
        transaction.create(db.collection('testActivityDeliveries').doc(event.id), {
          sessionId: event.sessionId,
        })
      },
    },
  ])
  const run = (subject: string, input: Parameters<typeof activity>[4]) =>
    activity(
      db,
      async () =>
        allowed ? { canManage: subject === 'manager', archived, ownerGeneration: 0 } : undefined,
      bus,
      subject,
      input,
    )
  const a = { ...scope, action: 'check-in', requestId: 'a' } as const
  const b = { ...a, requestId: 'b' }
  const attempts = await Promise.all([run('member', a), run('member', b)])
  assert.equal(attempts.filter(({ status }) => status === 'ok').length, 1)
  const winner = attempts[0].status === 'ok' ? a : b
  assert.equal((await run('member', winner)).status, 'ok')
  assert.equal(
    (
      await run('member', {
        ...winner,
        location: { latitude: 25, longitude: 121, accuracy: 5, capturedAt: 1 },
      })
    ).status,
    'conflict',
  )

  const list = { ...scope, action: 'list' } as const
  const entered = await run('member', list)
  assert.ok(entered.status === 'ok' && 'current' in entered && entered.current)
  const sessionId = entered.current.id
  const stranger = await run('other', list)
  assert.ok(stranger.status === 'ok' && 'sessions' in stranger && stranger.sessions)
  assert.equal(stranger.sessions.length, 0)
  const manager = await run('manager', list)
  assert.ok(manager.status === 'ok' && 'sessions' in manager && manager.sessions)
  assert.equal(manager.sessions.length, 1)

  const checkout = { ...scope, action: 'check-out', requestId: 'checkout', sessionId } as const
  assert.equal((await run('other', checkout)).status, 'conflict')
  assert.equal((await run('member', checkout)).status, 'ok')
  assert.equal((await run('member', checkout)).status, 'ok')
  const history = await run('member', list)
  assert.ok(history.status === 'ok' && 'sessions' in history)
  assert.equal(history.current, null)
  assert.ok(history.sessions[0].checkedOutAt !== undefined)
  const participation = await run('manager', { ...scope, action: 'participation' })
  assert.ok(
    participation.status === 'ok' && 'participants' in participation && participation.participants,
  )
  assert.deepEqual(participation.participants, ['member'])
  assert.deepEqual(Object.values(participation.calendar), [1])
  const events = await db.doc('repositories/repo').collection('events').get()
  assert.deepEqual(events.docs.map((doc) => doc.get('type')).sort(), [
    'activity.checked-in',
    'activity.checked-out',
  ])
  assert.equal((await db.collection('testActivityDeliveries').get()).size, 1)

  const sessions = db
    .doc('repositories/repo/activityOwners/organization:sample')
    .collection('activitySessions')
  const batch = db.batch()
  for (let i = 0; i < 51; i++) {
    batch.create(sessions.doc('legacy-' + i), { subject: i ? 'member' : 'early', checkedInAt: i })
  }
  await batch.commit()
  const projected = await run('manager', { ...scope, action: 'participation', from: 0, until: 51 })
  assert.ok('participants' in projected)
  assert.deepEqual(projected.participants, ['early', 'member'])
  assert.deepEqual(projected.calendar, { '1970-01-01': 51 })
  const restricted = await run('other', { ...scope, action: 'participation', member: 'member' })
  assert.ok('participants' in restricted)
  assert.deepEqual(restricted.participants, [])

  archived = true
  assert.equal((await run('member', checkout)).status, 'ok')
  assert.equal(
    (await run('member', { ...checkout, sessionId: 'another-session' })).status,
    'conflict',
  )
  assert.equal((await run('member', { ...a, requestId: 'new' })).status, 'conflict')
  allowed = false
  assert.equal((await run('member', list)).status, 'forbidden')
})

test('進行中場次阻止容器封存與移轉，完成後才可治理；歸屬世代隔離舊收據', async (t) => {
  const db = firestoreTest(t)
  const ownerId = 'organization:sample'
  const subject = 'member'
  const repositoryId = 'repo'
  const scope = { ownerId, repositoryId }
  await Promise.all([
    db.doc('users/member').set({ displayName: 'Member' }),
    db.doc('accounts/' + ownerId).set({ version: 1, members: [subject], directOwners: [subject] }),
  ])
  const store = firestoreRepositories(db)
  assert.ok(
    await store.create(
      { id: repositoryId, name: 'Repo', owner: { id: ownerId, kind: 'Organization' } },
      subject,
      1,
    ),
  )
  const bus = firestoreEventBus(db, [])
  const run = (input: Parameters<typeof activity>[4]) =>
    activity(
      db,
      async (tx) => activityAccess(ownerId, await store.permission(tx, repositoryId, subject)),
      bus,
      subject,
      input,
    )
  const start = { ...scope, action: 'check-in', requestId: 'start' } as const
  const transfer = {
    repositoryId,
    subject,
    sourceOwnerId: ownerId,
    destinationOwnerId: subject,
    requestId: 'transfer',
  }
  assert.equal((await run(start)).status, 'ok')
  const list = await run({ ...scope, action: 'list' })
  assert.ok('current' in list && list.current)
  const checkout = {
    ...scope,
    action: 'check-out',
    requestId: 'finish',
    sessionId: list.current.id,
  } as const
  assert.equal(await store.setArchived(ownerId, repositoryId, true, 1), false)
  assert.equal(await store.transfer(transfer, 1, null), false)
  assert.equal((await store.read(repositoryId))?.archived, false)
  assert.equal((await run(checkout)).status, 'ok')
  assert.equal(await store.setArchived(ownerId, repositoryId, true, 1), true)
  assert.equal((await run(checkout)).status, 'ok')
  assert.equal((await run({ ...start, requestId: 'new' })).status, 'conflict')
  assert.equal(await store.setArchived(ownerId, repositoryId, false, 1), true)
  assert.equal(await store.transfer(transfer, 1, null), true)
  assert.equal(
    await store.transfer(
      { ...transfer, requestId: 'back', sourceOwnerId: subject, destinationOwnerId: ownerId },
      null,
      1,
    ),
    true,
  )
  assert.equal((await run(start)).status, 'conflict')
  assert.equal((await run(checkout)).status, 'conflict')
  assert.equal(
    (await run({ ...start, requestId: 'delayed-new-id', expectedOwnerGeneration: 0 })).status,
    'conflict',
  )
  assert.equal(
    (await run({ ...start, requestId: 'new-generation', expectedOwnerGeneration: 2 })).status,
    'ok',
  )
  const next = await run({ ...scope, action: 'list' })
  assert.ok('current' in next && next.current)
  assert.notEqual(next.current.id, checkout.sessionId)
  assert.equal((await run({ ...checkout, requestId: 'late' })).status, 'conflict')
  assert.equal(
    (await run({ ...checkout, requestId: 'finish-next', sessionId: next.current.id })).status,
    'ok',
  )
})

test('封存與新場次並行，不能同時成立', async (t) => {
  const db = firestoreTest(t)
  const ownerId = 'organization:sample'
  const subject = 'member'
  const repositoryId = 'repo'
  await db
    .doc('accounts/' + ownerId)
    .set({ version: 1, members: [subject], directOwners: [subject] })
  const store = firestoreRepositories(db)
  assert.ok(
    await store.create(
      { id: repositoryId, name: 'Repo', owner: { id: ownerId, kind: 'Organization' } },
      subject,
      1,
    ),
  )
  const [start, archive] = await Promise.all([
    activity(
      db,
      async (tx) => activityAccess(ownerId, await store.permission(tx, repositoryId, subject)),
      firestoreEventBus(db, []),
      subject,
      { ownerId, repositoryId, action: 'check-in', requestId: 'start' },
    ),
    store.setArchived(ownerId, repositoryId, true, 1),
  ])
  assert.notEqual(start.status === 'ok', archive)
  assert.equal((await store.read(repositoryId))?.archived, archive)
})
