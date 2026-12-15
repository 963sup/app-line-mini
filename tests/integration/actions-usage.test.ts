import test from 'node:test'
import assert from 'node:assert/strict'
import { firestoreTest } from '../support/firestore.ts'
import { countRecentActionRuns } from '../../src/bootstrap/dependencies/repository/firestore/action-run.server.ts'

void test('業務流程用量依儲存庫、授權、可見流程和七天觸發時間計數', async (t) => {
  const db = firestoreTest(t)
  const now = 10 * 86400000
  const repo = db.doc('repositories/a')
  await repo.set({ ownerId: 'owner', name: 'Work', archived: false })
  for (const [repoId, id, workflow, time] of [
    ['a', 'first', 'review', now - 7 * 86400000],
    ['a', 'second', 'review', now],
    ['a', 'old', 'review', now - 7 * 86400000 - 1],
    ['a', 'future', 'review', now + 1],
    ['a', 'hidden', 'internal', now],
    ['b', 'foreign', 'review', now],
  ] as const)
    await db
      .doc('repositories/' + repoId + '/actionRuns/' + id)
      .set({ workflow, trigger: { occurredAt: time } })
  assert.deepEqual(await countRecentActionRuns(db, 'owner', 'a', ['review'], now), {
    status: 'ok',
    count: 2,
  })
  assert.deepEqual(await countRecentActionRuns(db, 'owner', 'a', [], now), {
    status: 'no-workflows',
  })
  assert.deepEqual(await countRecentActionRuns(db, 'other', 'a', ['review'], now), {
    status: 'not-found',
  })
})
