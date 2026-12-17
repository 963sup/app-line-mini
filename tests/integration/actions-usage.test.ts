import { readActionsUsage } from '../../src/contexts/repository/application/queries/actions/read-action-runs.ts'
import { actionWindow } from '../../src/contexts/repository/domain/actions/run-metrics.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { firestoreTest } from '../support/firestore.ts'
import { firestoreActionRunCount } from '../../src/bootstrap/dependencies/repository/firestore/action-run.server.ts'

void test('業務流程用量依儲存庫、授權、可見流程和七天觸發時間計數', async (t) => {
  const db = firestoreTest(t)
  const count = firestoreActionRunCount(db)
  const now = 10 * 86400000
  const repo = db.doc('repositories/a')
  await repo.set({ ownerId: 'owner', name: 'Work', archived: false })
  for (const [repoId, id, workflow, time] of [
    ['a', 'first', 'snapshot-inventory', now - 7 * 86400000],
    ['a', 'second', 'snapshot-inventory', now],
    ['a', 'old', 'snapshot-inventory', now - 7 * 86400000 - 1],
    ['a', 'future', 'snapshot-inventory', now + 1],
    ['a', 'hidden', 'internal', now],
    ['b', 'foreign', 'snapshot-inventory', now],
  ] as const)
    await db
      .doc('repositories/' + repoId + '/actionRuns/' + id)
      .set({ workflow, trigger: { occurredAt: time } })
  assert.deepEqual(await readActionsUsage('owner', 'a', count, now), {
    status: 'ok',
    count: 2,
  })
  assert.deepEqual(await count('owner', 'a', [], actionWindow(now)), {
    status: 'no-workflows',
  })
  assert.deepEqual(await readActionsUsage('other', 'a', count, now), {
    status: 'not-found',
  })
})
