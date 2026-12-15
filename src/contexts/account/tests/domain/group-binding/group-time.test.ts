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
