import test from 'node:test'
import assert from 'node:assert/strict'
import { transactionScopeBrand } from '../../../../../core/transaction/scope.ts'
import { runDueAppointments } from '../../../application/commands/actions/appointment.ts'
import type { Appointment } from '../../../domain/actions/appointment.ts'

void test('排程移轉後拒絕，未知結果保留重送，下一筆在原交易內完成', async () => {
  const scope = { [transactionScopeBrand]: true } as const
  const saved: Array<Appointment> = []
  const failed: Array<string> = []
  const enabled: Array<string> = []
  const count = await runDueAppointments(101, {
    work: { run: (work) => work(scope) },
    due: () => Promise.resolve(['moved', 'unknown', 'current']),
    store: (s) => {
      assert.equal(s, scope)
      return {
        key: () => '',
        list: () => Promise.resolve({ rows: [], nextCursor: null }),
        create: () => assert.fail(),
        read: (id) =>
          Promise.resolve({
            id,
            subject: id,
            ownerId: 'org',
            repositoryId: 'repo',
            ownerGeneration: 1,
            status: 'pending',
            scheduledAt: 100,
            createdAt: 1,
            operation: 'project.task.create',
            title: 'task',
          } as const),
        save: (record) => saved.push(record),
      }
    },
    repository: (s, _id, subject) => {
      assert.equal(s, scope)
      return Promise.resolve({
        ownerId: 'org',
        ownerGeneration: subject === 'moved' ? 2 : 1,
        archived: false,
        ownerAccess: { canManage: true },
      })
    },
    taskAccess: () => ({ canRead: true, canWrite: true }),
    enabled: (subject) => {
      enabled.push(subject)
      return Promise.resolve(true)
    },
    createTask: (s, task) => {
      assert.equal(s, scope)
      if (task.id === 'unknown') throw new Error('unknown')
      return Promise.resolve('ok' as const)
    },
    failure: (id) => failed.push(id),
  })
  assert.equal(count, 1)
  assert.deepEqual(failed, ['unknown'])
  assert.deepEqual(enabled, ['unknown', 'current'])
  assert.deepEqual(
    saved.map((r) => [r.id, r.result]),
    [
      ['moved', 'forbidden'],
      ['current', 'ok'],
    ],
  )
})
