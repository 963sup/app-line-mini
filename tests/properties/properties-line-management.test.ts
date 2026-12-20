import { participationPath } from '../../src/infrastructure/integrations/line/mini-app/line-url.protocol.ts'
import { resolveGroupActions } from '../../src/contexts/communication/application/channel-resolve-group-actions.query.ts'
import type { GroupBinding } from '../../src/contexts/communication/domain/channel-group-binding-resource-group.aggregate.ts'
import { personalEvent } from '../../src/contexts/communication/adapters/inbound/line/line-personal.adapter.ts'
import { expect, it, vi } from 'vitest'
import {
  privateCommandHelp,
  privateIntentRegistry,
} from '../../src/contexts/communication/adapters/inbound/line/line-command-help.adapter.ts'
import { handleSignedGroupIntents } from '../../src/contexts/communication/adapters/inbound/line/line-group-events.adapter.ts'
import { receiveCheckIn } from '../../src/contexts/communication/adapters/inbound/line/line-group-command.adapter.ts'
import { parseWebhook } from '../../src/contexts/communication/adapters/inbound/line/line-payload.adapter.ts'
import { selectEvents } from '../../src/infrastructure/integrations/line/messaging/events/line-events.protocol.ts'

const base = 'https://miniapp.line.me/test'
const userId = 'U' + 'a'.repeat(32)
const groupId = 'C' + 'b'.repeat(32)
const commands = [
  ['綁定專案', 'bind-project'],
  ['建立組織', 'new-organization'],
  ['建立企業', 'new-enterprise'],
  ['查詢組織', 'organizations'],
  ['查詢企業', 'enterprises'],
  ['建立企業團隊', 'enterprise-team'],
  ['建立組織團隊', 'organization-team'],
  ['建立儲存庫', 'new-repository'],
  ['查詢儲存庫', 'repositories'],
] as const

it.each(commands)('routes %s once and only in private chat', (text, action) => {
  const events = ['user', 'group', 'room'].map((type) => ({
    type: 'message',
    mode: 'active',
    message: { type: 'text', text },
    source: { type, userId },
    webhookEventId: type,
    timestamp: 42,
    replyToken: type,
  }))
  const batch = selectEvents(
    { destination: 'bot', events },
    privateCommandHelp(privateIntentRegistry(base, participationPath)),
  )
  expect(batch?.jobs).toMatchObject([
    {
      token: 'user',
      inlineReply: true,
      message: { type: 'text', text: expect.stringContaining(base + '/home?line=' + action) },
    },
  ])
})

function group(text: string, self = true, registered = true) {
  const payload = parseWebhook({
    destination: 'bot',
    events: [
      {
        type: 'message',
        mode: 'active',
        timestamp: 42,
        source: { type: 'group', userId, groupId },
        webhookEventId: 'one',
        replyToken: 'token',
        message: {
          type: 'text',
          text: '@bot ' + text,
          mention: { mentionees: [{ type: 'user', isSelf: self, index: 0, length: 4 }] },
        },
      },
    ],
  })
  if (!payload) throw Error('invalid fixture')
  const identify = vi.fn().mockResolvedValue(registered)
  const reply = vi.fn()
  const conversation = vi.fn()
  const handle = vi.fn().mockResolvedValue(undefined)
  const done = handleSignedGroupIntents(payload, {
    miniApp: base,
    leaveUrl: base + '/leave',
    historyUrl: base + '/history',
    identify,
    reply,
    conversation,
    leave: vi.fn(),
    recording: vi.fn(),
    verify: vi.fn(),
    access: () =>
      Promise.resolve(
        new Set([
          'attendance',
          'bindings',
          'unbind',
          'progress',
          'report',
          'deliver',
          'check',
          'accept',
          'question',
        ]),
      ),
    alreadyAccepted: vi.fn(),
    interaction: (message) => receiveCheckIn(message.text, handle),
    processReply: vi.fn(),
  })
  return { done, identify, reply, conversation, handle }
}
it.each(['綁定'])('requires a real self mention for %s', async (text) => {
  const ignored = group(text, false)
  await ignored.done
  expect(ignored.reply).not.toHaveBeenCalled()
  expect(ignored.identify).not.toHaveBeenCalled()
  const result = group(text)
  await result.done
  expect(result.identify).toHaveBeenCalledExactlyOnceWith(userId, groupId, 42)
  const expected = base + '/home?line=bind&groupId=' + groupId
  expect(result.reply).toHaveBeenCalledExactlyOnceWith(
    'token',
    expect.stringContaining(expected),
    expect.any(String),
  )
  expect(result.conversation).not.toHaveBeenCalled()
  const denied = group(text, true, false)
  await denied.done
  expect(JSON.stringify(denied.reply.mock.calls)).not.toContain(groupId)
})
it.each([
  ['簽到', 'check-in'],
  ['簽退', 'check-out'],
  ['休息', 'break'],
])('preserves explicit repository for %s', async (text, action) => {
  const result = group(text + ' repo1')
  await result.done
  expect(result.handle).toHaveBeenCalledExactlyOnceWith({
    capability: 'check-in-out',
    action,
    target: 'repo1',
  })
  expect(result.conversation).not.toHaveBeenCalled()
})
it('keeps leave details out of replies and Q&A', async () => {
  const result = group('請假 personal')
  await result.done
  expect(result.conversation).not.toHaveBeenCalled()
  expect(result.reply).toHaveBeenCalledExactlyOnceWith(
    'token',
    expect.stringContaining(base + '/leave'),
    'leave-application',
  )
  expect(JSON.stringify(result.reply.mock.calls)).not.toContain('personal')
})
it('keeps group ID lookup private', async () => {
  const privateText = (text: string) =>
    personalEvent({
      mode: 'active',
      type: 'message',
      source: { type: 'user', userId },
      message: { type: 'text', text },
      replyToken: 'token',
      webhookEventId: 'id',
      timestamp: 42,
    })
  expect(privateText('查詢群組 ID')?.command.action).toBe('group-id')
  expect(privateText('查詢群組ID')).toBeUndefined()
  const ignored = group('查詢群組ID')
  await ignored.done
  expect(ignored.identify).not.toHaveBeenCalled()
})

it.each([
  ['查詢綁定', 'bindings'],
  ['解除綁定', 'unbind'],
  ['查詢進度', 'progress'],
  ['填報進度', 'report'],
  ['交付', 'deliver'],
  ['質檢', 'check'],
  ['驗收', 'accept'],
])('routes %s without minting a binding proof', async (text, action) => {
  const ignored = group(text, false)
  await ignored.done
  expect(ignored.reply).not.toHaveBeenCalled()
  const result = group(text)
  await result.done
  expect(result.identify).not.toHaveBeenCalled()
  expect(result.reply).toHaveBeenCalledExactlyOnceWith(
    'token',
    expect.stringContaining(base + '/home?line=' + action + '&groupId=' + groupId),
    'group-work-' + action,
  )
})

const pairing: GroupBinding = {
  resource: { kind: 'Repository', id: 'one' },
  groupId,
  ownerId: 'organization:one',
  incarnation: '1',
  subject: 'owner',
  revision: 'v1',
  state: 'active',
  capturedAt: 20,
  activatedAt: 30,
  capabilities: { 'check-in-out': 40 },
}
const access = {
  canRead: true,
  canWrite: true,
  canMaintain: false,
  canManageAccess: false,
  archived: false,
  ownerId: pairing.ownerId,
  ownerGeneration: 1,
}
function resolve(rows: Array<GroupBinding>, timestamp = 42, target?: string, present = true) {
  return resolveGroupActions({ groupId, timestamp, target }, rows, {
    present: () => Promise.resolve(present),
    managed: () => Promise.resolve(undefined),
    work: (id) => Promise.resolve(id === 'one' ? access : undefined),
    attendance: (row) => Promise.resolve(row.resource.id === 'one'),
    conversation: () => Promise.resolve(undefined),
  })
}
it('requires the same active generation and the event-time capability on the selected repository', async () => {
  const other: GroupBinding = { ...pairing, resource: { kind: 'Repository', id: 'two' } }
  expect(await resolve([pairing, other], 42, 'two')).toEqual(
    new Set(['progress', 'report', 'deliver']),
  )
  expect(await resolve([{ ...pairing, capabilities: {} }, other])).toEqual(
    new Set(['progress', 'report', 'deliver']),
  )
  expect(await resolve([pairing], 39)).toEqual(new Set(['progress', 'report', 'deliver']))
  expect(await resolve([pairing], 40)).toEqual(
    new Set(['progress', 'report', 'deliver', 'attendance']),
  )
  expect(await resolve([pairing], 29)).toEqual(new Set())
  expect(await resolve([pairing], 42, undefined, false)).toEqual(new Set())
  for (const rows of [
    [],
    [{ ...pairing, state: 'disabled' as const }],
    [{ ...pairing, revision: '' }],
    [{ ...pairing, groupId: 'other' }],
    [{ ...pairing, activatedAt: 43 }],
    [{ ...pairing, incarnation: '2', capabilities: {} }],
  ])
    expect(await resolve(rows)).toEqual(new Set())
})
