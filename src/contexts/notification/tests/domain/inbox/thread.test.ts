import assert from 'node:assert/strict'
import test from 'node:test'
import { applyAssignment } from '../../../domain/inbox/thread.ts'

test('再次指派保留收藏；已處理的事件重送或亂序送達保留接收者狀態', () => {
  const stored = {
    version: 2,
    occurredAt: 10,
    read: true,
    saved: true,
    done: true,
    subscribed: true,
  }
  for (const version of [1, 2])
    assert.equal(applyAssignment(stored, { version, occurredAt: 1 }), stored)
  assert.deepEqual(applyAssignment(stored, { version: 5, occurredAt: 20 }), {
    version: 5,
    occurredAt: 20,
    read: false,
    saved: true,
    done: false,
    subscribed: true,
  })
})

test('取消訂閱後的指派不重開 Thread', () => {
  const current = {
    version: 1,
    occurredAt: 1,
    read: true,
    saved: true,
    done: true,
    subscribed: false,
  }
  assert.equal(applyAssignment(current, { version: 2, occurredAt: 2 }), current)
  const resumed = { ...current, subscribed: true, subscribedSince: 10 }
  assert.equal(applyAssignment(resumed, { version: 2, occurredAt: 9 }), resumed)
  assert.equal(applyAssignment(resumed, { version: 3, occurredAt: 11 }).version, 3)
})
