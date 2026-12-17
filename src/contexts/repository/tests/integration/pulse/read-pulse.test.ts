import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { readRepositoryPulse } from '../../../../../bootstrap/dependencies/repository/firestore/pulse.server.ts'

void test('Pulse 按 UTC 區間彙總同庫關閉事件，重關及撤權可區分', async (t) => {
  const db = firestoreTest(t)
  const now = Date.UTC(2026, 1, 10, 12)
  const start = Date.UTC(2026, 1, 4)
  await db.doc('repositories/r').set({ ownerId: 'organization:a' })
  const account = db.doc('accounts/organization:a')
  await account.set({ members: ['reader'], directOwners: [] })
  for (const [repo, id, at, reason] of [
    ['r', 'before', start - 1, 'completed'],
    ['r', 'start', start, 'completed'],
    ['r', 'now', now, 'duplicate'],
    ['r', 'future', now + 1, 'not_planned'],
    ['s', 'foreign', now, 'completed'],
  ] as const)
    await db.doc('repositories/' + repo + '/events/' + id).set({
      actorId: 'closer',
      type: 'issue.closed',
      id,
      issueId: 'one',
      number: 1,
      occurredAt: at,
      reason,
    })
  for (const [id, ownerId, actorId] of [
    ['own', 'organization:a', 'reader'],
    ['peer', 'organization:a', 'peer'],
    ['old', 'organization:old', 'old-owner'],
  ]) {
    await db
      .doc('repositories/r/events/' + id)
      .set({ type: 'activity.checked-in', ownerId, actorId, occurredAt: now })
  }
  await db.doc('repositories/r/events/created').set({
    type: 'issue.created',
    resourceKind: 'issue',
    number: 1,
    occurredAt: start,
    actorId: 'reader',
    repositoryId: 'r',
  })
  const result = await readRepositoryPulse(db, 'reader', 'r', 7, now)
  assert.equal(result.status, 'ok')
  assert.deepEqual(result.pulse.participants, ['closer', 'reader'])
  assert.equal(result.pulse.activeIssues, 1)
  assert.deepEqual(result.pulse.opened, [{ number: 1, at: start }])
  assert.equal(result.pulse.closures, 2)
  assert.equal(result.pulse.issues, 1)
  assert.deepEqual(
    result.pulse.daily.map((day) => day.count),
    [1, 0, 0, 0, 0, 0, 1],
  )
  assert.deepEqual(result.pulse.reasons, { completed: 1, not_planned: 0, duplicate: 1 })
  assert.deepEqual(
    result.pulse.recent.map((event) => event.id),
    ['now', 'start'],
  )
  await account.update({ members: [] })
  assert.deepEqual(await readRepositoryPulse(db, 'reader', 'r', 30, now), { status: 'not-found' })
})
