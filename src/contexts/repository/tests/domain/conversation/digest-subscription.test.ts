import assert from 'node:assert/strict'
import test from 'node:test'
import { decideDigestSubscription } from '../../../domain/daily-digest/digest-subscription.ts'
import { nextDigestSlot } from '../../../domain/daily-digest/digest-window.ts'
import type { Conversation } from '../../../domain/conversation/conversation.ts'

void test('摘要訂閱拒絕跨管理者、過期時段與舊版本，僅相同變更可重送', () => {
  const now = 100
  const policy = {
    id: 'p',
    subject: 'owner',
    resource: { kind: 'Repository' as const, id: 'r' },
    bindingRevision: 'b',
    startedAt: 0,
    expiresAt: nextDigestSlot(now) + 1,
    authors: [],
    notice: '已告知',
  }
  const record: Conversation = { policy, revision: 0, messages: [], removed: [], summary: null }
  const command = {
    action: 'conversation-set-digest' as const,
    version: 0,
    policyId: 'p',
    recipient: 'recipient',
    notice: '每日交付',
  }
  assert.equal(decideDigestSubscription(record, 'other', command, now).status, 'forbidden')
  assert.equal(
    decideDigestSubscription(
      { ...record, policy: { ...policy, expiresAt: nextDigestSlot(now) } },
      'owner',
      command,
      now,
    ).status,
    'invalid',
  )
  const enabled = decideDigestSubscription(record, 'owner', command, now)
  assert.ok('record' in enabled && enabled.record)
  assert.deepEqual(decideDigestSubscription(enabled.record, 'owner', command, now), {
    status: 'ok',
  })
  const cancel = { ...command, recipient: null }
  assert.equal(
    decideDigestSubscription(record, 'owner', { ...cancel, version: -1 }, now).status,
    'conflict',
  )
  const version = Number.MAX_SAFE_INTEGER
  const exhausted = { ...enabled.record, digestVersion: version }
  assert.deepEqual(decideDigestSubscription(exhausted, 'owner', { ...command, version }, now), {
    status: 'ok',
  })
  assert.deepEqual(decideDigestSubscription(exhausted, 'owner', { ...cancel, version }, now), {
    status: 'conflict',
  })
  assert.equal(decideDigestSubscription(enabled.record, 'owner', cancel, now).status, 'conflict')
  const cancelled = decideDigestSubscription(
    enabled.record,
    'owner',
    { ...cancel, version: 1 },
    now,
  )
  assert.ok('record' in cancelled && cancelled.record)
  assert.deepEqual(
    decideDigestSubscription(
      cancelled.record,
      'owner',
      { action: 'conversation-digest-settings' },
      now,
    ),
    { status: 'ok', policyId: 'p', version: 2, nextAt: null },
  )
  assert.equal(decideDigestSubscription(cancelled.record, 'owner', command, now).status, 'conflict')
})
