import assert from 'node:assert/strict'
import test from 'node:test'
import { prepareConversationOperation } from '../../../application/commands/conversation/prepare-conversation-operation.ts'
import {
  archiveConversationAttachment,
  sameAttachmentTarget,
} from '../../../application/commands/conversation/archive-attachment.ts'
import type { Conversation } from '../../../domain/conversation/conversation.ts'

void test('訂閱僅可送給本人，取消不需要收件人識別', async () => {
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
    mayManage: () => Promise.resolve(true),
    activeBinding: () => Promise.resolve({ revision: 'b' }),
    permitted: () => Promise.resolve(true),
    transfer: () => Promise.try(() => assert.fail()),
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

void test('附件發布必須維持原來源、操作者與歸屬世代，未授權及外部網址不下載', async () => {
  const target = { repositoryId: 'repo', ownerId: 'org', subject: 'owner', ownerGeneration: 1 }
  assert.equal(sameAttachmentTarget(target, { ...target }), true)
  for (const changed of [
    undefined,
    { ...target, ownerGeneration: 2 },
    { ...target, ownerId: 'other' },
    { ...target, repositoryId: 'other' },
    { ...target, subject: 'other' },
  ])
    assert.equal(sameAttachmentTarget(target, changed), false)
  const event = {
    kind: 'message',
    id: 'message',
    at: 1,
    author: 'author',
    text: 'receipt',
    attachment: 'file',
  } as const
  const ports = {
    authorize: () => Promise.resolve(undefined),
    download: () => Promise.try(() => assert.fail('not authorized')),
    publish: () => Promise.try(() => assert.fail('not authorized')),
  }
  await archiveConversationAttachment(event, 10, ports)
  await archiveConversationAttachment({ ...event, externalContent: true }, 10, {
    ...ports,
    authorize: () => Promise.try(() => assert.fail('external')),
  })
})
