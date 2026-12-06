import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../support/firestore.ts'
import { attendance } from '../../src/contexts/repository/adapters/out/firestore-attendance.server.ts'
import { firestoreEventBus } from '../../src/contexts/repository/composition/persistence.server.ts'

test('出勤交易原子記錄事件，拒絕並行、過期操作與撤權後讀取', async (t) => {
  const db = firestoreTest(t)
  const scope = { ownerId: 'organization:sample', repositoryId: 'repo' }
  let archived = false
  let allowed = true
  const bus = firestoreEventBus(db, [{
    name: 'test-checkout',
    type: 'attendance.checked-out',
    handle(tx, event) {
      tx.create(db.collection('testAttendanceDeliveries').doc(event.id), { sessionId: event.sessionId })
    },
  }])
  const run = (subject: string, input: Parameters<typeof attendance>[4]) =>
    attendance(db, async () => allowed ? { canManage: subject === 'manager', archived } : undefined,
      bus, subject, input)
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
  assert.ok(stranger.status === 'ok' && 'sessions' in stranger)
  assert.equal(stranger.sessions.length, 0)
  const manager = await run('manager', list)
  assert.ok(manager.status === 'ok' && 'sessions' in manager)
  assert.equal(manager.sessions.length, 1)

  const checkout = { ...scope, action: 'check-out', requestId: 'checkout', sessionId } as const
  assert.equal((await run('other', checkout)).status, 'conflict')
  assert.equal((await run('member', checkout)).status, 'ok')
  assert.equal((await run('member', checkout)).status, 'ok')
  const history = await run('member', list)
  assert.ok(history.status === 'ok' && 'sessions' in history)
  assert.equal(history.current, null)
  assert.ok(history.sessions[0].checkedOutAt !== undefined)
  const events = await db.doc('repositories/repo').collection('events').get()
  assert.deepEqual(events.docs.map(doc => doc.get('type')).sort(), [
    'attendance.checked-in', 'attendance.checked-out',
  ])
  assert.equal((await db.collection('testAttendanceDeliveries').get()).size, 1)

  archived = true
  assert.equal((await run('member', { ...a, requestId: 'new' })).status, 'conflict')
  allowed = false
  assert.equal((await run('member', list)).status, 'forbidden')
})
