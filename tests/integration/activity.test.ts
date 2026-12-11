import assert from 'node:assert/strict'
import test from 'node:test'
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
      async () => (allowed ? { canManage: subject === 'manager', archived } : undefined),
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
