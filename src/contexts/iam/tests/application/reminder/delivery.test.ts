import assert from 'node:assert/strict'
import test from 'node:test'
import { transactionScopeBrand } from '../../../../../core/transaction/scope.ts'
import { deliverDueSourceReminders } from '../../../application/commands/reminder/manage-source-reminder.ts'
import { discussionAnnouncementRead } from '../../../application/commands/read-receipt/mark-announcement-read.ts'
import type { SourceReminder } from '../../../domain/reminder/source-reminder.ts'

void test('部分失敗不阻止其他到期提醒，重送不覆寫，撤權停送', async () => {
  const records = new Map<string, SourceReminder>()
  for (const recipientId of ['revoked', 'future', 'recipient'])
    records.set(recipientId, {
      recipientId,
      target: { kind: 'milestone', repositoryId: 'repo', milestoneId: 'm' },
      identity: 'source',
      version: 1,
      enabled: true,
      nextAt: recipientId === 'future' ? 100 : 0,
      delivery: null,
    })
  let errors = 0
  const writes: Array<string> = []
  const sources: Array<string> = []
  const failed = await deliverDueSourceReminders(10, {
    due: () => Promise.resolve(['failure', 'future', 'recipient', 'recipient', 'revoked']),
    work: { run: (callback) => callback({ [transactionScopeBrand]: true }) },
    store: (scope) => ({
      readById: (id) => {
        assert.ok(scope[transactionScopeBrand])
        return id === 'failure'
          ? Promise.reject(new Error('unavailable'))
          : Promise.resolve(records.get(id))
      },
      save: (row) => {
        records.set(row.recipientId, row)
        writes.push(row.recipientId)
      },
    }),
    report: () => {
      errors++
    },
    sources: {
      milestone: (_scope, subject) => {
        sources.push(subject)
        return Promise.resolve(
          subject === 'revoked'
            ? undefined
            : { identity: 'source', ownerId: 'o', number: 1, title: 'M', dueOn: '1970-01-01' },
        )
      },
      projectDate: () => Promise.reject(new Error('unexpected source')),
    },
  })
  assert.equal(failed, 1)
  assert.equal(errors, 1)
  assert.deepEqual(writes, ['recipient', 'revoked'])
  assert.deepEqual(sources, writes)
  assert.equal(records.get('recipient')?.delivery?.deliveredAt, 10)
  assert.equal(records.get('revoked')?.enabled, false)
})

void test('公告轉移後舊世代不得讀寫收據，重送只寫一次', async () => {
  const publication = { id: 'd', repositoryId: 'r', ownerId: 'o', ownerGeneration: 2, version: 3 }
  const input = { action: 'mark' as const, ownerGeneration: 2, version: 3 }
  const source = () => Promise.resolve(publication)
  const writes: Array<number> = []
  const receipt = () => ({
    read: () => Promise.resolve(writes.at(-1)),
    mark: (v: number) => {
      writes.push(v)
    },
  })
  assert.equal(
    (
      await discussionAnnouncementRead({ ...input, ownerGeneration: 1 }, source, () =>
        assert.fail(),
      )
    ).status,
    'conflict',
  )
  assert.equal(
    (
      await discussionAnnouncementRead(
        input,
        () => Promise.resolve(undefined),
        () => assert.fail(),
      )
    ).status,
    'not-found',
  )
  for (let i = 0; i < 2; i++)
    assert.deepEqual(await discussionAnnouncementRead(input, source, receipt), {
      status: 'ok',
      read: true,
    })
  assert.deepEqual(writes, [3])
})
