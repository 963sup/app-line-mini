import assert from 'node:assert/strict'
import test from 'node:test'
import { applyAssignment, applyMention } from '../../../domain/inbox/thread.ts'

void test('再次指派保留收藏；已處理的事件重送或亂序送達保留接收者狀態', () => {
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

void test('取消訂閱後的指派不重開 Thread', () => {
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

void test('independent mention revisions do not compare with assignment versions; replay and muted state are stable', () => {
  const assignment = applyAssignment(undefined, { version: 10, occurredAt: 100 })
  const current = { ...assignment, read: true, done: true, saved: true }
  const mentioned = applyMention(current, { contentRevision: 2, occurredAt: 90 })
  assert.ok(mentioned)
  assert.equal(mentioned.version, 10)
  assert.equal(mentioned.mentionRevision, 2)
  assert.equal(mentioned.occurredAt, 100)
  assert.equal(mentioned.saved, true)
  assert.equal(mentioned.read, false)
  assert.equal(applyMention(mentioned, { contentRevision: 2, occurredAt: 90 }), mentioned)
  const first = applyMention(undefined, { contentRevision: 100, occurredAt: 200 })
  assert.ok(first)
  const laterAssignment = applyAssignment(first, { version: 1, occurredAt: 201 })
  assert.equal(laterAssignment.version, 1)
  assert.equal(laterAssignment.mentionRevision, 100)
  assert.equal(laterAssignment.reason, 'assignment')
  const muted = { ...laterAssignment, subscribed: false }
  assert.equal(applyMention(muted, { contentRevision: 101, occurredAt: 202 }), muted)
  const resumed = { ...muted, subscribed: true, subscribedSince: 205 }
  assert.equal(applyMention(resumed, { contentRevision: 101, occurredAt: 202 }), resumed)
})

void test('Watch-only threads keep flags on replay, and a direct newer occurrence subscribes the resource', async () => {
  const { applyCollaboration } = await import('../../../domain/inbox/collaboration.ts')
  const { changeWatch, watchesActivity } =
    await import('../../../domain/subscription/repository-watch.ts')
  const fact = {
    type: 'issue.created',
    repositoryId: 'r',
    resourceKind: 'issue' as const,
    resourceId: 'i',
    actorId: 'a',
    occurredAt: 100,
    collaborationRevision: 1,
    mentionedUserIds: [],
    participantIds: [],
  }
  const first = applyCollaboration(undefined, fact, 'watch')!
  assert.equal(first.resourceSubscribed, false)
  const saved = { ...first, read: true, saved: true, done: true }
  assert.equal(applyCollaboration(saved, fact, 'watch'), saved)
  const next = applyCollaboration(
    saved,
    { ...fact, collaborationRevision: 2, occurredAt: 101 },
    'mention',
  )!
  assert.equal(next.resourceSubscribed, true)
  assert.equal(next.saved, true)
  assert.equal(next.done, false)
  assert.equal(next.read, false)
  assert.equal(applyCollaboration(next, fact, 'participation'), next)
  const legacy = changeWatch(undefined, true, 90)!
  assert.equal(watchesActivity(legacy, 'issue', 'issue.created', 100), false)
  assert.equal(watchesActivity(legacy, 'issue', 'issue.closed', 100), true)
  const all = changeWatch(legacy, { mode: 'all' }, 110)!
  assert.equal(watchesActivity(all, 'pull', 'pull.created', 109), false)
  assert.equal(watchesActivity(all, 'pull', 'pull.created', 110), true)
  assert.equal(changeWatch(all, { mode: 'all' }, 120), all)
  assert.equal(changeWatch(all, false, 120), undefined)
})
