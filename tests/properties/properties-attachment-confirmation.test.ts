import { expect, it, vi } from 'vitest'
import {
  archiveConversationAttachment,
  authorizeAttachmentArchive,
} from '../../src/contexts/communication/application/channel-archive-attachment.command.ts'
import { prepareConversationOperation } from '../../src/contexts/communication/application/channel-prepare-conversation-operation.command.ts'
import { groupKnowledge } from '../../src/contexts/communication/domain/channel-conversation-group-knowledge.service.ts'
import { confirmedTools } from '../../src/contexts/communication/domain/channel-confirmed-item-confirmed-tools.service.ts'
import type { Conversation } from '../../src/contexts/communication/domain/channel-conversation.aggregate.ts'
import { publishFileRevision } from '../../src/contexts/operations/application/resource-write-file.command.ts'
import { manageRestrictedAnnouncement } from '../../src/contexts/collaboration/application/repository-manage-restricted-announcement.command.ts'
import type { RestrictedAnnouncement } from '../../src/contexts/collaboration/domain/repository-content-restricted-announcement.policy.ts'

const resource = { kind: 'Repository', id: 'repo' } as const
const message = { id: 'message', author: 'author', text: '會議通知', at: 4 }
const record: Conversation = {
  policy: {
    id: 'policy',
    resource,
    bindingRevision: 'binding',
    subject: 'manager',
    authors: [message.author],
    archiveAttachmentsToFiles: true,
    notice: 'recording',
    startedAt: 1,
    expiresAt: 10,
  },
  messages: [message],
  evidenceSequence: 1,
  revision: 1,
  summary: null,
}

it('rechecks the collected attachment before download and before committing a staged object', async () => {
  const event = { ...message, kind: 'message', attachment: 'file' } as const
  for (const change of [
    'none',
    'denied',
    'revoked',
    'transferred',
    'removed',
    'edited',
    'archived',
  ]) {
    const effects: Array<string> = []
    let staged = false
    const authorize = () =>
      authorizeAttachmentArchive(
        {
          ...record,
          messages:
            staged && change === 'removed'
              ? []
              : [staged && change === 'edited' ? { ...event, at: 5 } : event],
        },
        'policy',
        event,
        {
          permitted: () =>
            Promise.resolve(change !== 'denied' && !(staged && change === 'revoked')),
          repository: () =>
            Promise.resolve({
              ownerId: 'owner',
              ownerGeneration: staged && change === 'transferred' ? 3 : 1,
              ownerAccess: { canManage: true },
              archived: staged && change === 'archived',
            }),
        },
      )
    await archiveConversationAttachment(event, 1, {
      authorize,
      download: () => {
        effects.push('download')
        return Promise.resolve({ name: 'note', bytes: new Uint8Array([1]) })
      },
      publish: (_, name, bytes, commit) =>
        publishFileRevision(
          () => {
            staged = true
            effects.push('stage')
            return Promise.resolve({
              name,
              path: 'attempt',
              size: bytes.byteLength,
              sha256: 'digest',
            })
          },
          async (file) =>
            commit(await authorize(), (verified, authorized) => {
              expect(verified).toEqual({
                repositoryId: 'repo',
                ownerId: 'owner',
                ownerGeneration: 1,
                subject: 'manager',
              })
              expect(authorized).toBe(true)
              effects.push('save')
              return Promise.resolve({
                status: 'ok' as const,
                fileId: 'file',
                revisionId: 'rev',
                version: 1,
                path: file.path,
              })
            }),
          (path) => Promise.resolve(effects.push('discard ' + path)),
        ),
    })
    expect(effects, change).toEqual(
      change === 'denied'
        ? []
        : ['download', 'stage', change === 'none' ? 'save' : 'discard attempt'],
    )
  }
})

function review(title: string) {
  let current: Conversation = {
    ...record,
    candidates: [
      {
        id: 'candidate',
        kind: 'announcement',
        title,
        date: null,
        assignee: null,
        status: 'pending',
        revision: 2,
        sources: [message.id],
      },
    ],
  }
  let adoption: RestrictedAnnouncement | undefined
  const save = vi.fn((next: Conversation) => {
    current = next
  })
  const publish = vi.fn((next: RestrictedAnnouncement) => {
    adoption = next
  })
  const confirm = (permitted = true) =>
    prepareConversationOperation(
      'manager',
      {
        action: 'conversation-review-candidate',
        decision: 'confirm',
        resource,
        policyId: 'policy',
        candidateId: 'candidate',
        revision: 2,
        destination: 'bot',
        groupId: 'group',
      },
      current,
      {
        recipientSubject: undefined,
        mayManage: () => Promise.resolve(true),
        permitted: () => Promise.resolve(permitted),
        activeBinding: () => Promise.resolve({ revision: 'binding' }),
        evidence: { similarityFor: vi.fn(), load: vi.fn(), page: vi.fn(), put: vi.fn() },
        transfer: (source, tool, command) => {
          expect(command).toEqual({ action: 'adopt' })
          expect(tool).toMatchObject({
            id: 'candidate',
            origin: 'candidate',
            version: 2,
            item: { kind: 'announcement', title },
          })
          return manageRestrictedAnnouncement(
            { action: 'adopt' },
            { id: 'restricted', title: tool.item.title, sourceSubject: source.policy.subject },
            { subject: 'manager', canManage: true, archived: false },
            { read: () => Promise.resolve(adoption), save: publish },
          )
        },
        save,
        revoke: vi.fn(),
        now: () => 6,
        newId: vi.fn(),
      },
    )
  return {
    save,
    publish,
    confirm,
    read: () => current,
    remove: () => {
      current = { ...current, messages: [] }
    },
  }
}

it('keeps reviewed group aliases private and suppresses conflicting or lost evidence', async () => {
  const group = review('別名:甲=乙')
  expect(await group.confirm()).toEqual({ status: 'ok' })
  expect(await group.confirm()).toEqual({ status: 'ok' })
  expect(group.save).toHaveBeenCalledOnce()
  expect(confirmedTools(group.read())).toEqual([])
  expect(groupKnowledge(group.read())).toMatchObject([{ kind: 'alias', key: '甲', value: '乙' }])
  expect(
    groupKnowledge({
      ...group.read(),
      policy: { ...record.policy, aliases: [{ alias: '甲', term: '丙' }] },
    }),
  ).toEqual([])
  group.remove()
  expect(await group.confirm()).toEqual({ status: 'conflict' })
  expect(groupKnowledge(group.read())).toEqual([])
  expect(group.publish).not.toHaveBeenCalled()
})

it('adopts an ordinary notice once and refuses stale or revoked confirmation replays', async () => {
  const notice = review(message.text)
  expect(await notice.confirm(false)).toEqual({ status: 'not-found' })
  expect(notice.save).not.toHaveBeenCalled()
  expect(notice.publish).not.toHaveBeenCalled()
  expect(await notice.confirm()).toEqual({ status: 'ok' })
  expect(groupKnowledge(notice.read())).toEqual([])
  expect(await notice.confirm()).toEqual({ status: 'ok' })
  expect(await notice.confirm(false)).toEqual({ status: 'not-found' })
  notice.remove()
  expect(await notice.confirm()).toEqual({ status: 'conflict' })
  expect(confirmedTools(notice.read())).toEqual([])
  expect(notice.save).toHaveBeenCalledOnce()
  expect(notice.publish).toHaveBeenCalledExactlyOnceWith({
    id: 'restricted',
    title: message.text,
    sourceSubject: 'manager',
  })
})
