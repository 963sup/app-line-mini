/*
# LINE 事件的來源與主體隔離

## Purpose

LINE 事件的來源與主體隔離。避免把群組 ID 當作個人身分。

```ts
selectEvents(payload, entries) // → active subscribed events in source order with original source and actor identity
selectEvents(incompleteMatchedPayload, entries) // → entire batch rejected
```

## Scope

簽章驗證之後的事件選擇與 Batch 投影，含訊息、編輯、撤回、成員變更及個人互動。

## Laws

### LINE-EVENT-01

只將符合訂閱條件的 active 事件送往已登錄操作。群組與聊天室識別不可代替使用者。保留事件順序、來源、操作者、訊息或成員識別，缺少必要識別不可產生可執行工作。已匹配的事件缺少必要明細時整批拒絕。文字確認只能產生回覆，後續本人 Postback 才能派送操作。

## Authority

LINE-EVENT-01 依據 [來源契約](../../../src/infrastructure/integrations/line/README.md)。

## Invariants

只將符合訂閱條件的 active 事件送往已登錄操作。

## State Transitions

同一來源可依序收到訊息、編輯及撤回，各項保留原始事件 ID。待機事件與不符訂閱者不入列。

## Edge Cases

群組身分與聊天室成員異動、重複訊息與撤回。交叉檢查文字與 Postback 的事件種類、本人身分和回覆權杖。編輯訊息的明細不授予已讀能力，非數字時間不進入工作。特定文字指令優先於一般訊息訂閱，同類匹配採第一筆。

## Counterexamples

校準刻意模擬把群組 ID 當作個人身分，應由 LINE-EVENT-01 捕獲。

## Known Limitations

不執行實際 LINE 收送、驗簽、外部認證或 Inbox 持久化。

## Unresolved Design Decisions

本範圍沒有待決政策。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import * as fc from 'fast-check'
import { selectEvents } from '../../../src/infrastructure/integrations/line/messaging/events/line-events.protocol.ts'
import type { ChatEntry } from '../../../src/infrastructure/integrations/line/messaging/events/line-events.protocol.ts'

const group = { type: 'group', groupId: 'g' }
const room = { type: 'room', roomId: 'r', userId: 'a' }
const user = { type: 'user', userId: 'b' }
const text = { type: 'text', id: 'm', text: 'hello', markAsReadToken: 'read' }
const members = [{ userId: 'x' }, { userId: 'y' }]
const fixtures = [
  { type: 'message', source: group, message: text },
  { type: 'messageEdited', source: room, message: { type: 'text', id: 'm', text: 'edit' } },
  { type: 'unsend', source: room, unsend: { messageId: 'm' } },
  { type: 'memberJoined', source: group, joined: { members } },
  { type: 'memberLeft', source: room, left: { members } },
  { type: 'accountLink', source: user, link: { result: 'ok', nonce: 'n' } },
  { type: 'beacon', source: user, beacon: { hwid: 'h' } },
  { type: 'videoPlayComplete', source: user, videoPlayComplete: { trackingId: 'v' } },
  { type: 'follow', source: user, replyToken: 'reply' },
  { type: 'message', source: room, message: { id: 'i', type: 'image' } },
  { type: 'message', source: group, message: text, mode: 'standby' },
  { type: 'leave', source: group },
  { type: 'message', source: { type: 'group' }, message: text },
  { type: 'join', source: room },
]
const subscriptions: Array<NonNullable<ChatEntry['event']>> = [
  'message',
  'messageEdited',
  'unsend',
  'memberJoined',
  'memberLeft',
  'accountLink',
  'beacon',
  'videoPlayComplete',
  'follow',
  'leave',
  'join',
]
const entries: Array<ChatEntry> = subscriptions.map((event) => ({
  event,
  operation: 'op.' + event,
  conversations: event === 'join' ? ['group'] : ['group', 'room', 'user'],
  requiresSubject: event === 'leave',
  messageType: event === 'message' ? 'text' : undefined,
  delivery: 'reply',
  publicReply: 'ok',
  onEvent: () => Promise.resolve(),
}))
const accepted = [
  ['message', 'group', 'g', undefined, { messageId: 'm', detail: text, readToken: 'read' }],
  [
    'messageEdited',
    'room',
    'r',
    'a',
    { messageId: 'm', detail: { type: 'text', id: 'm', text: 'edit' } },
  ],
  ['unsend', 'room', 'r', 'a', { messageId: 'm' }],
  ['memberJoined', 'group', 'g', undefined, { memberIds: ['x', 'y'] }],
  ['memberLeft', 'room', 'r', 'a', { memberIds: ['x', 'y'] }],
  ['accountLink', 'user', 'b', 'b', { detail: { result: 'ok', nonce: 'n' } }],
  ['beacon', 'user', 'b', 'b', { detail: { hwid: 'h' } }],
  ['videoPlayComplete', 'user', 'b', 'b', { detail: { trackingId: 'v' } }],
  ['follow', 'user', 'b', 'b', {}],
] as const
// A malformed subscribed event invalidates its whole batch, including the valid prefix.
const malformed = [
  { type: 'follow', source: user, webhookEventId: '' },
  { type: 'follow', source: user, webhookEventId: 42 },
  { type: 'accountLink', source: user },
  { type: 'message', source: user, message: { type: 'text' } },
  { type: 'unsend', source: room },
  { type: 'unsend', source: room, unsend: { messageId: 42 } },
  { type: 'memberJoined', source: group, joined: {} },
  { type: 'memberLeft', source: room },
]
const registration: ChatEntry = {
  conversations: ['user'],
  text: 'confirm',
  postback: 'accept',
  operation: 'approval',
  inlineReply: true,
  publicReply: 'Confirm?',
  privatePostback: () => Promise.resolve('ok'),
}
const postback = {
  type: 'postback',
  source: user,
  mode: 'active',
  webhookEventId: 'p',
  replyToken: 'second',
  postback: { data: 'accept' },
}
const invalidActions = [
  { replyToken: 42 },
  { webhookEventId: '' },
  { webhookEventId: 1 },
  { postback: { data: 'accept', params: 42 } },
  { postback: { data: 'accept', params: { amount: 1 } } },
]

const question = {
  mode: 'active',
  webhookEventId: 'q',
  replyToken: 'first',
  type: 'message',
  source: user,
  message: { type: 'text', text: 'confirm' },
}
function subscription(event: ChatEntry['event']) {
  const entry = entries.find((candidate) => candidate.event === event)
  if (!entry) throw new Error('Missing subscription: ' + event)
  return entry
}
const activeGroup = { ...group, userId: 'a' }
const edited = { id: 'edited', markAsReadToken: 'stale' }
const plainReply = {
  eventId: 'q',
  token: 'first',
  message: { type: 'text', text: 'Confirm?' },
  inlineReply: true,
}
const privateContext = {
  subject: 'b',
  sourceId: 'b',
  type: 'postback',
  timestamp: undefined,
  conversation: 'user',
  eventId: 'p',
  destination: 'bot',
}
const noJob = { destination: 'bot', jobs: [], ignored: 1 }
function one(job: unknown) {
  return { destination: 'bot', jobs: [job], ignored: 0 }
}

const shortcut: ChatEntry = {
  conversations: ['user'],
  text: '建立',
  requiresSubject: true,
  inlineReply: true,
  publicReply: '選擇資源',
}
const privateMessage = {
  ...question,
  source: { type: 'user', userId: 'U' + 'a'.repeat(32) },
  timestamp: 42,
  message: { type: 'text', text: '建立' },
}

// Each row varies one source, subscription or delivery constraint. Expectations are public batches.
const cases: Array<[string, Record<string, unknown>, ChatEntry, unknown]> = [
  [
    'registered shortcut envelope',
    privateMessage,
    shortcut,
    one({ ...plainReply, message: { type: 'text', text: '選擇資源' } }),
  ],
  ['shortcut without actor', { ...privateMessage, source: { type: 'user' } }, shortcut, noJob],
  ['shortcut with malformed actor', { ...privateMessage, source: user }, shortcut, noJob],
  ['shortcut without event time', { ...privateMessage, timestamp: undefined }, shortcut, noJob],
  ['shortcut with fractional event time', { ...privateMessage, timestamp: 42.5 }, shortcut, noJob],
  [
    'missing handler',
    { ...question, type: 'follow' },
    { ...subscription('follow'), onEvent: undefined },
    one({ eventId: 'q', token: 'first', message: { type: 'text', text: 'ok' } }),
  ],
  [
    'postback params and time',
    { ...postback, timestamp: 123, postback: { data: 'accept', params: { date: '2026-01-02' } } },
    registration,
    one({
      eventId: 'p',
      inlineReply: true,
      token: 'second',
      command: {
        operation: 'approval',
        delivery: 'reply',
        context: { ...privateContext, timestamp: 123, params: { date: '2026-01-02' } },
      },
    }),
  ],
  ['missing source', { ...question, source: null }, registration, noJob],
  ['wrong message event', { ...question, type: 'follow' }, registration, noJob],
  ['wrong postback event', { ...postback, type: 'follow' }, registration, noJob],
  [
    'absent text selector',
    { ...question, message: { type: 'text' } },
    { ...registration, text: undefined },
    noJob,
  ],
  [
    'absent postback selector',
    { ...postback, postback: {} },
    { ...registration, postback: undefined },
    noJob,
  ],
  ['unmatched postback', { ...postback, postback: { data: 'other' } }, registration, noJob],
  [
    'no reply before event ID validation',
    { ...question, replyToken: undefined, webhookEventId: '' },
    registration,
    noJob,
  ],
  [
    'ordinary postback needs reply',
    { ...postback, replyToken: undefined, webhookEventId: '' },
    { ...registration, privatePostback: undefined },
    noJob,
  ],
  [
    'missing user and empty token',
    { ...postback, source: { type: 'user' }, replyToken: '' },
    registration,
    noJob,
  ],
  [
    'group message cannot confirm',
    { ...question, source: activeGroup },
    { ...registration, conversations: ['group'] },
    one(plainReply),
  ],
  [
    'no private handler',
    question,
    { ...registration, privatePostback: undefined },
    one(plainReply),
  ],
  [
    'group postback cannot confirm',
    { ...postback, source: activeGroup },
    { ...registration, conversations: ['group'] },
    one({ ...plainReply, eventId: 'p', token: 'second' }),
  ],
  [
    'push never consumes reply',
    postback,
    { ...registration, delivery: 'push' },
    one({
      eventId: 'p',
      inlineReply: true,
      token: null,
      command: { operation: 'approval', delivery: 'push', context: privateContext },
    }),
  ],
  [
    'private command without reply',
    { ...postback, replyToken: undefined },
    registration,
    one({
      eventId: 'p',
      inlineReply: true,
      token: null,
      command: { operation: 'approval', delivery: 'none', context: privateContext },
    }),
  ],
  [
    'edit is not a read receipt',
    {
      ...question,
      type: 'messageEdited',
      message: edited,
      timestamp: 'late',
      source: { ...group, userId: 42 },
    },
    subscription('messageEdited'),
    one({
      eventId: 'q',
      token: 'first',
      command: {
        kind: 'event',
        operation: 'op.messageEdited',
        delivery: 'reply',
        reply: 'ok',
        context: {
          destination: 'bot',
          eventId: 'q',
          type: 'messageEdited',
          conversation: 'group',
          sourceId: 'g',
          subject: undefined,
          messageId: 'edited',
          detail: edited,
        },
      },
    }),
  ],
  [
    'non-string source ID',
    { ...question, type: 'follow', source: { ...group, groupId: 42 } },
    subscription('follow'),
    noJob,
  ],
  [
    'empty subject',
    { ...question, type: 'leave', source: { ...group, userId: '' } },
    subscription('leave'),
    noJob,
  ],
]
for (const [replyToken, delivery] of [
  [42, 'reply'],
  ['', 'reply'],
  ['first', 'none'],
] as const) {
  cases.push([
    'unusable reply ' + String(replyToken),
    { ...question, type: 'follow', replyToken },
    { ...subscription('follow'), delivery },
    one({
      eventId: 'q',
      token: null,
      command: {
        kind: 'event',
        operation: 'op.follow',
        delivery: 'none',
        reply: undefined,
        context: {
          destination: 'bot',
          eventId: 'q',
          type: 'follow',
          conversation: 'user',
          sourceId: 'b',
          subject: 'b',
        },
      },
    }),
  ])
}

const law = 'LINE-EVENT-01'
const histories = fc.array(fc.integer({ min: 0, max: fixtures.length - 1 }), {
  minLength: 1,
  maxLength: 22,
})
oracleProperty<typeof histories extends fc.Arbitrary<infer H> ? H : never, unknown>({
  id: law,
  law: {
    statement:
      '只將符合訂閱條件的 active 事件送往已登錄操作。群組與聊天室識別不可代替使用者。保留事件順序、來源、操作者、訊息或成員識別，缺少必要識別不可產生可執行工作。已匹配的事件缺少必要明細時整批拒絕。文字確認只能產生回覆，後續本人 Postback 才能派送操作。',
    authority: 'src/infrastructure/integrations/line/README.md',
    limits: '不執行實際 LINE 收送、驗簽、外部認證或 Inbox 持久化。',
  },
  owns: [
    'src/infrastructure/integrations/line/messaging/events/line-events.protocol.ts#matches',
    'src/infrastructure/integrations/line/messaging/events/line-events.protocol.ts#selectEvents',
  ],
  histories: {
    arbitrary: histories,
    fixedSeeds: [42],
    runs: 60,
    fixed: [
      { name: '群組身分與聊天室成員異動', history: fixtures.map((_, i) => i) },
      { name: '重複訊息與撤回', history: [0, 0, 1, 2, 10] },
    ],
  },
  model(h) {
    const jobs = h.flatMap((key, index) => {
      if (key >= accepted.length) return []
      const [type, conversation, sourceId, subject, detail] = accepted[key]
      const eventId = String(index)
      const receipt = key === 8
      return [
        {
          eventId,
          token: receipt ? 'reply' : null,
          ...(key === 0 ? { readToken: 'read' } : {}),
          command: {
            kind: 'event',
            operation: 'op.' + type,
            delivery: receipt ? 'reply' : 'none',
            reply: receipt ? 'ok' : undefined,
            context: {
              eventId,
              type,
              conversation,
              sourceId,
              subject,
              destination: 'bot',
              timestamp: 100 + index,
              ...detail,
            },
          },
        },
      ]
    })
    return {
      batch: { destination: 'bot', jobs, ignored: h.length - jobs.length },
      specific: one(plainReply),
      firstSubscription: one({
        eventId: 'q',
        token: 'first',
        message: { type: 'text', text: 'ok' },
      }),
      boundaries: cases.map(([name, , , expected]) => [name, expected]),
      invalid: malformed.map(() => null),
      refused: invalidActions.map(() => null),
      confirmation: {
        destination: 'bot',
        ignored: 3,
        jobs: [
          {
            inlineReply: true,
            readToken: 'read',
            eventId: 'q',
            token: 'first',
            message: {
              type: 'text',
              text: 'Confirm?',
              quickReply: {
                items: [
                  { type: 'action', action: { type: 'postback', label: '確認', data: 'accept' } },
                ],
              },
            },
          },
          {
            inlineReply: true,
            eventId: 'p',
            token: 'second',
            command: {
              operation: 'approval',
              delivery: 'reply',
              context: {
                subject: 'b',
                sourceId: 'b',
                type: 'postback',
                timestamp: undefined,
                conversation: 'user',
                eventId: 'p',
                destination: 'bot',
              },
            },
          },
        ],
      },
    }
  },
  driver(h, observe) {
    try {
      const events = h.map((key, index) => ({
        mode: 'active',
        webhookEventId: String(index),
        timestamp: 100 + index,
        ...structuredClone(fixtures[key]),
      }))
      const invalid = malformed.map((event) =>
        selectEvents(
          {
            destination: 'bot',
            events: [
              { ...fixtures[0], mode: 'active', webhookEventId: 'first' },
              { mode: 'active', webhookEventId: 'second', ...event },
            ],
          },
          entries,
        ),
      )
      const confirmationQuestion = { ...question, message: { ...text, text: 'confirm' } }
      const confirmation = selectEvents(
        {
          destination: 'bot',
          events: [
            confirmationQuestion,
            postback,
            { ...confirmationQuestion, replyToken: undefined },
            { ...confirmationQuestion, message: { ...text, text: 'other' } },
            { ...confirmationQuestion, message: { type: 'image', text: 'confirm' } },
          ],
        },
        [registration],
      )
      const refused = invalidActions.map((patch) =>
        selectEvents({ destination: 'bot', events: [{ ...postback, ...patch }] }, [registration]),
      )
      observe('result', {
        firstSubscription: selectEvents(
          { destination: 'bot', events: [{ ...question, type: 'follow' }] },
          [{ ...subscription('follow'), onEvent: undefined }, subscription('follow')],
        ),
        specific: selectEvents({ destination: 'bot', events: [question] }, [
          subscription('message'),
          { ...registration, privatePostback: undefined },
          { ...registration, publicReply: 'second' },
        ]),
        boundaries: cases.map(([name, event, entry]) => [
          name,
          selectEvents({ destination: 'bot', events: [structuredClone(event)] }, [entry]),
        ]),
        batch: selectEvents({ destination: 'bot', events }, entries),
        invalid,
        confirmation,
        refused,
      })
    } catch (error) {
      observe('result', { threw: error instanceof Error ? error.name : 'unknown' })
    }
  },
  check: (_, trace, expected) =>
    differs('result', law, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: '把群組 ID 當作個人身分',
      law,
      history: { fixed: '群組身分與聊天室成員異動' },
      corrupt(trace) {
        const value = structuredClone(trace[0].value) as {
          batch: { jobs: Array<{ command: { context: { subject: string } } }> }
        }
        value.batch.jobs[0].command.context.subject = 'g'
        return [{ checkpoint: 'result', value }]
      },
    },
  ],
})
