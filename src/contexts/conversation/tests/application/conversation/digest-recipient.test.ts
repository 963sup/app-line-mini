import assert from 'node:assert/strict'
import test from 'node:test'
import { prepareConversationOperation } from '../../../application/commands/conversation/prepare-conversation-operation.ts'
import type { Conversation } from '../../../domain/conversation/conversation.ts'

test('訂閱僅可送給本人，取消不需要收件人識別', async () => {
  const resource = { kind: 'Repository', id: 'repo' } as const
  let record: Conversation = {
    policy: {
      id: 'p',
      resource,
      subject: 'owner',
      bindingRevision: 'b',
      notice: '已告知',
      authors: [],
      startedAt: 1,
      expiresAt: 864000000,
    },
    messages: [],
    removed: [],
    revision: 0,
    summary: null,
  }
  const input = {
    action: 'conversation-set-digest',
    resource,
    destination: 'bot',
    groupId: 'group',
    policyId: 'p',
    version: 0,
    recipient: 'line-user',
    notice: '每日交付',
  } as const
  const ports = {
    mayManage: async () => true,
    activeBinding: async () => ({ revision: 'b' }),
    permitted: async () => true,
    transfer: async () => assert.fail(),
    save: (next: Conversation) => {
      record = next
    },
    revoke: () => assert.fail(),
    now: () => 100,
    newId: () => 'id',
  }
  const original = record
  for (const recipientSubject of [undefined, 'other']) {
    assert.equal(
      (await prepareConversationOperation('owner', input, record, { ...ports, recipientSubject }))
        .status,
      'forbidden',
    )
    assert.equal(record, original)
  }
  assert.equal(
    (
      await prepareConversationOperation('owner', input, record, {
        ...ports,
        recipientSubject: 'owner',
      })
    ).status,
    'ok',
  )
  assert.equal(record.digest?.recipient, input.recipient)
  assert.equal(
    (
      await prepareConversationOperation(
        'owner',
        { ...input, version: 1, recipient: null },
        record,
        { ...ports, recipientSubject: undefined },
      )
    ).status,
    'ok',
  )
  assert.ok(!record.digest)
})
