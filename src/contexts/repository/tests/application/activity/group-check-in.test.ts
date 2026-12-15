import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import { canEnableGroupCheckIn } from '../../../domain/activity/group-check-in.ts'
import { authorizeBoundCheckIn } from '../../../application/queries/activity/authorize-bound-check-in.ts'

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
