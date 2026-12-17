import assert from 'node:assert/strict'
import test from 'node:test'
import { prepareConversationOperation } from '../../../application/commands/conversation/prepare-conversation-operation.ts'
import {
  archiveConversationAttachment,
  authorizeAttachmentArchive,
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

void test('封存再次查核當前授權、政策世代與原附件來源', async () => {
  const event = {
    kind: 'message',
    id: 'message',
    at: 10,
    author: 'author',
    text: 'receipt',
    attachment: 'file',
  } as const
  const record: Conversation = {
    policy: {
      id: 'p',
      resource: { kind: 'Repository', id: 'repo' },
      subject: 'owner',
      bindingRevision: 'b',
      authors: ['author'],
      startedAt: 0,
      expiresAt: 100,
      notice: '已授權',
      archiveAttachmentsToFiles: true,
    },
    revision: 1,
    removed: [],
    summary: null,
    messages: [event],
  }
  const ports = {
    permitted: () => Promise.resolve(true),
    repository: (id: string, subject: string) => {
      assert.equal(id, 'repo')
      assert.equal(subject, 'owner')
      return Promise.resolve({
        ownerId: 'org',
        ownerGeneration: 1,
        archived: false,
        ownerAccess: { canManage: true },
      })
    },
  }
  assert.deepEqual(await authorizeAttachmentArchive(record, 'p', event, ports), {
    repositoryId: 'repo',
    ownerId: 'org',
    subject: 'owner',
    ownerGeneration: 1,
  })
  const rejected = {
    ...ports,
    repository: () => Promise.try(() => assert.fail('來源失效不得讀取目的庫')),
  }
  for (const changed of [
    { ...record, messages: [], removed: [event.id] },
    { ...record, messages: [{ ...event, at: 11 }] },
    { ...record, policy: { ...record.policy, id: 'next' } },
    { ...record, policy: { ...record.policy, authors: [] } },
    { ...record, policy: { ...record.policy, archiveAttachmentsToFiles: false } },
  ])
    assert.equal(await authorizeAttachmentArchive(changed, 'p', event, rejected), undefined)
  assert.equal(
    await authorizeAttachmentArchive(record, 'p', event, {
      ...rejected,
      permitted: () => Promise.resolve(false),
    }),
    undefined,
  )
})
