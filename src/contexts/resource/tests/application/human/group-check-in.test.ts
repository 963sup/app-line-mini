import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import { commitGroupCheckIn } from '../../../application/commands/human/group-check-in.ts'
import { canEnableGroupCheckIn } from '../../../domain/human/group-check-in.ts'
import { authorizeBoundCheckIn } from '../../../application/queries/human/authorize-bound-check-in.ts'

void test('群組打卡只開放未封存的組織庫', () => {
  assert.equal(canEnableGroupCheckIn({ organizationOwned: true, archived: false }), true)
  assert.equal(canEnableGroupCheckIn({ organizationOwned: true, archived: true }), false)
  assert.equal(canEnableGroupCheckIn({ organizationOwned: false, archived: false }), false)
})

void test('組織庫移回原 Owner 後，舊綁定仍不可打卡', async () => {
  const ownerId = 'organization:' + randomUUID()
  const binding = {
    resource: { kind: 'Repository', id: randomUUID() },
    ownerId,
    incarnation: '1',
    subject: 'admin',
    groupId: 'g',
    state: 'active',
    revision: 'r',
    capturedAt: 1,
    activatedAt: 2,
    capabilities: { 'check-in-out': 2 },
  } as const
  const current = { ownerId, ownerGeneration: 3, archived: false }
  assert.equal(await authorizeBoundCheckIn(binding, () => Promise.resolve(current)), undefined)
  const renewed = { ...binding, incarnation: '3' }
  assert.equal(await authorizeBoundCheckIn(renewed, () => Promise.resolve(current)), current)
  assert.equal(
    await authorizeBoundCheckIn(renewed, () => Promise.resolve({ ...current, archived: true })),
    undefined,
  )
  assert.equal(await authorizeBoundCheckIn(renewed, () => Promise.resolve(undefined)), undefined)
})

void test('群組來源不符時不查權或執行，重送不再排程回覆', async () => {
  const binding = {
    groupId: 'other',
    resource: { kind: 'Repository', id: 'target' },
    ownerId: 'organization:' + randomUUID(),
    incarnation: '0',
    subject: 'admin',
    state: 'active',
    revision: '1',
    capturedAt: 1,
    activatedAt: 2,
    capabilities: { 'check-in-out': 2 },
  } as const
  const outcomes: Array<string> = []
  const run = () =>
    commitGroupCheckIn(
      { action: 'check-out', capability: 'check-in-out', target: binding.resource.id },
      { groupId: 'expected', subject: 'actor', eventId: 'e', occurredAt: 3 },
      {
        exists: () => Promise.resolve(outcomes.length > 0),
        bindings: () => Promise.resolve([binding]),
        isPresent: () => assert.fail('不可使用其他群組的在席證明'),
        authorize: () => assert.fail('不可查詢其他群組的權限'),
        perform: () => assert.fail('不可變更活動'),
        record: (entry) => outcomes.push(entry.result),
        stageReply: ({ status }) => {
          outcomes.push(status)
          return 'reply'
        },
      },
    )
  assert.equal((await run())?.replyId, 'reply')
  assert.equal(await run(), undefined)
  assert.deepEqual(outcomes, ['unbound', 'unbound'])
})
