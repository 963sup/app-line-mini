import assert from 'node:assert/strict'
import test from 'node:test'
import { canConsumeGroupLookup } from '../../../domain/group-binding/group-binding.ts'
import { activeLineCapability } from '../../../domain/group-binding/active-line-capability.ts'

void test('群組查核從取得時有效，十分鐘到期且只能使用一次', () => {
  const now = 1_000_000
  for (const time of [now, now - 599_999])
    assert.equal(canConsumeGroupLookup(undefined, time, now), true)
  for (const time of [now + 1, now - 600_000, NaN, Infinity, undefined])
    assert.equal(canConsumeGroupLookup(undefined, time, now), false)
  assert.equal(canConsumeGroupLookup(true, now, now), false)
})

void test('事件發生時須已啟用綁定及能力', () => {
  const binding = {
    state: 'active',
    groupId: 'g',
    ownerId: 'o',
    resource: { kind: 'Repository', id: 'r' },
    subject: 'u',
    revision: 'v',
    capturedAt: 1,
    activatedAt: 99,
    capabilities: { 'issue-closed': 100 },
  } as const
  assert.equal(activeLineCapability(binding, 'issue-closed', 100), true)
  assert.equal(activeLineCapability(binding, 'issue-closed', 99), false)
  assert.equal(activeLineCapability(binding, 'check-in-out', 100), false)
  for (const activatedAt of [101, NaN, Infinity, -Infinity])
    assert.equal(activeLineCapability({ ...binding, activatedAt }, 'issue-closed', 100), false)
  assert.equal(activeLineCapability({ ...binding, state: 'disabled' }, 'issue-closed', 100), false)
})

void test('綁定與首次能力沿用核銷決策時間，離群同刻即失效', async () => {
  const { manageLineGroup } =
    await import('../../../application/commands/group-binding/manage-line-group.ts')
  const { activateGroupBinding, presentSinceLookup } =
    await import('../../../domain/group-binding/group-binding.ts')
  const times: Array<number | undefined> = []
  const result = await manageLineGroup(
    { action: 'bind', resource: { kind: 'Repository', id: 'r' }, groupId: 'g' },
    'u',
    { ownerId: 'owner', allowed: ['issue-closed'] },
    {
      bindings: () => Promise.resolve([]),
      isPresent: () => Promise.resolve(true),
      bind: (input, now) => {
        const row = activateGroupBinding(input, 100, now, 'rev')
        times.push(row.activatedAt, row.capabilities['issue-closed'])
        return Promise.resolve(true)
      },
      update: () => assert.fail(),
      remove: () => assert.fail(),
      recordChange: (_input, _actor, _owner, time) => {
        times.push(time)
      },
    },
    150,
    'issue-closed',
  )
  assert.equal(result.status, 'ok')
  assert.deepEqual(times, [150, 150, 150])
  assert.equal(presentSinceLookup(100, 100), false)
  assert.equal(presentSinceLookup(99, 100), true)
})
