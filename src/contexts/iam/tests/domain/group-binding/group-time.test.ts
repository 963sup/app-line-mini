import assert from 'node:assert/strict'
import test from 'node:test'
import {
  advancesGroupEvidence,
  canConsumeGroupLookup,
} from '../../../domain/group-binding/group-binding.ts'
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

void test('不完整或異常的離群與核銷記錄無法證明在席或查核可用', async () => {
  const { presentSinceLookup } = await import('../../../domain/group-binding/group-binding.ts')
  assert.equal(canConsumeGroupLookup(false, 100, 100), true)
  for (const used of ['true', 1, null]) assert.equal(canConsumeGroupLookup(used, 100, 100), false)
  assert.equal(presentSinceLookup(undefined, 100), true)
  for (const time of [NaN, Infinity, -Infinity]) {
    assert.equal(presentSinceLookup(undefined, time), false)
    assert.equal(presentSinceLookup(time, 100), false)
  }
  assert.equal(presentSinceLookup('100', 99), false)
  assert.equal(presentSinceLookup(null, 100), false)
})

void test('兩個設定入口共用來源授權，撤權不讀取綁定，能力資格由來源決定', async () => {
  const { manageGroupSettings } =
    await import('../../../application/commands/group-binding/manage-line-group.ts')
  const resource = { kind: 'Repository', id: 'r' } as const
  const commands = [
    { kind: 'scoped', data: { resource, action: 'inspect' } },
    { kind: 'legacy', data: { repositoryId: resource.id, action: 'inspect' } },
  ] as const
  const settings = {
    bindings: () => Promise.resolve([]),
    isPresent: () => assert.fail(),
    bind: () => assert.fail(),
    remove: () => assert.fail(),
    update: () => assert.fail(),
    recordChange: () => assert.fail(),
  }
  const policies = {
    now: () => 100,
    canEnableGroupCheckIn: () => true,
    eligibleForGroupDelivery: () => false,
  }
  for (const command of commands) {
    const result = await manageGroupSettings(
      'actor',
      command,
      { ...settings, bindings: () => assert.fail() },
      {
        ...policies,
        resolve: (target, actor) => {
          assert.deepEqual(target, resource)
          assert.equal(actor, 'actor')
          return Promise.resolve({ status: 'forbidden' } as const)
        },
      },
    )
    assert.deepEqual(result, { status: 'forbidden' })
  }
  const sources = {
    ...policies,
    resolve: () =>
      Promise.resolve({
        status: 'ok',
        target: {
          ownerId: 'organization:00000000-0000-0000-0000-000000000000',
          incarnation: '1',
          public: true,
          archived: false,
          organizationOwned: true,
        },
      } as const),
  }
  assert.deepEqual(await manageGroupSettings('actor', commands[0], settings, sources), {
    status: 'ok',
    bindings: [],
    available: ['check-in-out'],
  })
  assert.deepEqual(await manageGroupSettings('actor', commands[1], settings, sources), {
    status: 'ok',
    eligible: false,
    state: 'unbound',
  })
})

void test('相同或較舊的群組觀測不得重新開放核銷，也不得回退 Bot 離群時間', () => {
  assert.equal(advancesGroupEvidence(undefined, 100), true)
  assert.equal(advancesGroupEvidence(100, 101), true)
  for (const observed of [100, 99]) assert.equal(advancesGroupEvidence(100, observed), false)
})
