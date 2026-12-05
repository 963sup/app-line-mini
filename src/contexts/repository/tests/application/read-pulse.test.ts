import assert from 'node:assert/strict'
import test from 'node:test'
import { firestoreTest } from '../../../../../tests/support/firestore.ts'
import { readRepositoryPulse } from '../../adapters/out/firestore-pulse.server.ts'

test('Pulse 按 UTC 區間彙總同庫關閉事件，重關及撤權可區分', async (t) => {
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
      type: 'issue.closed',
      id,
      issueId: 'one',
      number: 1,
      occurredAt: at,
      reason,
    })
  const result = await readRepositoryPulse(db, 'reader', 'r', 7, now)
  assert.equal(result.status, 'ok')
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
