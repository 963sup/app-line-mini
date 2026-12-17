import assert from 'node:assert/strict'
import test from 'node:test'
import * as v from 'valibot'
import {
  appointmentForActor,
  processDueAppointments,
} from '../../src/bootstrap/operations/repository/actions/appointment.server.ts'
import { performTask } from '../../src/bootstrap/operations/project/task/task.server.ts'
import { contract } from '../../src/contexts/repository/contracts/operations/actions/appointment.contract.ts'
import { ensureFirebaseUser } from '../../src/infrastructure/integrations/firebase-admin/auth/identity.server.ts'
import { firestoreTest } from '../support/firestore.ts'

void test('單次預約與待辦來源同交易：時間下限、重送、並行、取消、移轉與撤權', async (t) => {
  const db = firestoreTest(t)
  const subject = crypto.randomUUID()
  const other = crypto.randomUUID()
  await ensureFirebaseUser(subject)
  await ensureFirebaseUser(other)
  const ownerId = 'organization:' + crypto.randomUUID()
  const repositoryId = crypto.randomUUID()
  const repo = db.doc('repositories/' + repositoryId)
  const account = db.doc('accounts/' + ownerId)
  await account.set({ members: [subject, other], directOwners: [subject], version: 1 })
  await repo.set({
    ownerId,
    name: 'Appointment',
    nameKey: 'appointment',
    ownerGeneration: 0,
    archived: false,
  })
  const now = Date.now()
  const at = now + 60000
  const scope = { subject, ownerId, repositoryId }
  const base = {
    ...scope,
    action: 'create' as const,
    operation: 'project.task.create' as const,
    title: 'Scheduled work',
    scheduledAt: at,
    expectedOwnerGeneration: 0,
    requestId: crypto.randomUUID(),
  }
  const run = (input: unknown, actor = subject, time = now) =>
    appointmentForActor({ subject: actor }, v.parse(contract.input, input), db, time)
  const list = async () => {
    const result = await run({ ...scope, action: 'list' })
    assert.ok(result.status === 'ok' && 'rows' in result)
    return result.rows
  }
  const taskCount = async () => (await db.collection('projectTasks').get()).size
  const create = async (fields: Partial<typeof base> = {}) => {
    const result = await run({ ...base, requestId: crypto.randomUUID(), ...fields })
    assert.ok(result.status === 'ok' && 'row' in result && result.row)
    return result.row
  }
  assert.equal((await run({ ...base, subject: other }, other)).status, 'forbidden')
  assert.equal((await run({ ...base, expectedOwnerGeneration: 1 })).status, 'conflict')
  assert.equal((await run({ ...base, scheduledAt: now })).status, 'invalid')
  const pair = await Promise.all([run(base), run(base)])
  assert.deepEqual(pair[0], pair[1])
  assert.equal((await run({ ...base, title: 'Different' })).status, 'conflict')
  assert.equal((await list()).length, 1)
  assert.equal(await taskCount(), 0)
  assert.equal(await processDueAppointments(db, at - 1), 0)
  assert.equal(await taskCount(), 0)
  assert.deepEqual(
    await Promise.all([processDueAppointments(db, at), processDueAppointments(db, at)]),
    [0, 0],
  )
  assert.equal(await taskCount(), 1)
  const done = (await list())[0]
  assert.equal(done.status, 'succeeded')
  assert.equal(done.finishedAt, at)
  assert.equal((await run(base, subject, at + 1)).status, 'ok')
  assert.equal(
    (await run({ ...scope, action: 'cancel', id: done.id, expectedOwnerGeneration: 0 })).status,
    'conflict',
  )
  const tasks = await performTask({ subject }, { ...scope, action: 'list' }, db)
  assert.ok(tasks.status === 'ok' && 'rows' in tasks)
  assert.deepEqual(tasks.rows, [{ id: done.id, title: base.title, date: null, completed: false }])
  const cancelled = await create({ title: 'Cancelled' })
  const cancel = { ...scope, action: 'cancel', id: cancelled.id, expectedOwnerGeneration: 0 }
  assert.equal((await run(cancel)).status, 'ok')
  assert.equal((await run(cancel)).status, 'ok')
  const revoked = await create({ title: 'Revoked' })
  await account.update({ directOwners: [other] })
  assert.equal(await processDueAppointments(db, at), 0)
  assert.equal((await db.doc('scheduleAppointments/' + revoked.id).get()).get('status'), 'rejected')
  assert.equal((await run({ ...scope, action: 'list' })).status, 'forbidden')
  await account.update({ directOwners: [subject] })
  const moved = await create({ title: 'Old generation' })
  await repo.update({ ownerGeneration: 1 })
  assert.equal(await processDueAppointments(db, at), 0)
  assert.equal((await db.doc('scheduleAppointments/' + moved.id).get()).get('status'), 'rejected')
  assert.equal((await list()).length, 0)
  assert.equal(await taskCount(), 1)
  const archive = await create({ title: 'Archived', expectedOwnerGeneration: 1 })
  await repo.update({ archived: true })
  assert.equal(await processDueAppointments(db, at), 0)
  assert.equal((await db.doc('scheduleAppointments/' + archive.id).get()).get('status'), 'rejected')
  assert.equal(await taskCount(), 1)
})
