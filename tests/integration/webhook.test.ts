import type { messagingApi } from '@line/bot-sdk'
import test from 'node:test'
import { firestoreTest } from '../support/firestore.ts'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { handleGroupEvents } from '../../src/adapters/in/line/group-events.ts'
import { lineGroupBindings } from '../../src/infrastructure/persistence/iam/firestore/line-group-bindings.server.ts'
import { receive } from '../../src/bootstrap/operations/line-messaging/receive.server.ts'
import { deliveryOutbox } from '../../src/infrastructure/integrations/line/messaging/delivery/outbox.server.ts'
import { openInbox } from '../../src/infrastructure/integrations/line/messaging/inbox/inbox.server.ts'
import { processCommand } from '../../src/infrastructure/integrations/line/messaging/chat/command.server.ts'
import { processReply } from '../../src/infrastructure/integrations/line/messaging/delivery/reply.server.ts'
import type { ChatEntry } from '../../src/infrastructure/integrations/line/messaging/events/events.ts'
import { menuDefinition } from '../../src/infrastructure/integrations/line/messaging/rich-menu/grid.ts'

const url = 'https://miniapp.line.me/123-example'
const entry = {
  text: '測試',
  postback: 'action=test',
  conversations: ['user', 'group'],
  publicReply: url,
} satisfies ChatEntry
const envelope = (events: Array<unknown>) => JSON.stringify({ destination: 'channel', events })
const message = {
  mode: 'active',
  type: 'message',
  source: { type: 'group' },
  message: {
    type: 'text',
    text: '@Bot ' + entry.text,
    mention: { mentionees: [{ type: 'user', isSelf: true, index: 0, length: 4 }] },
  },
  replyToken: 'reply-1',
  webhookEventId: 'event-1',
}
function request(body: string, original = body) {
  const headers = {
    'x-line-signature': createHmac('sha256', 'secret').update(original).digest('base64'),
  }
  return new Request('https://app.test/api/line/webhook', { method: 'POST', body, headers })
}

void test('即時回覆工作使用訊息內的已讀 token', async () => {
  const body = envelope([
    {
      ...message,
      markAsReadToken: 'unused',
      message: { ...message.message, markAsReadToken: 'read' },
    },
  ])
  const response = await receive(
    request(body),
    'secret',
    [{ ...entry, inlineReply: true }],
    (batch) => {
      assert.equal(batch.jobs.length, 1)
      assert.equal(batch.jobs[0]?.readToken, 'read')
      assert.equal(batch.jobs[0]?.token, 'reply-1')
    },
  )
  assert.equal(response.status, 200)
})

void test('驗簽先於解析，Verify、未知與 standby 不送訊息，持久化失敗可重送', async () => {
  for (const [req, status] of [
    [request('changed', envelope([])), 403],
    [new Request('https://app.test'), 403],
    [request('{'), 400],
    [request('{}'), 400],
    [request(envelope([])), 200],
    [
      request(
        envelope([
          { ...message, mode: 'standby' },
          { type: 'unknown' },
          { ...message, replyToken: null },
        ]),
      ),
      200,
    ],
  ] as const) {
    assert.equal((await receive(req, 'secret', [entry], () => assert.fail())).status, status)
  }
  await assert.rejects(
    receive(request(envelope([message])), 'secret', [entry], () => {
      throw Error('disk full')
    }),
  )
})

void test('並行重送、批次、重啟及過期租約：每個事件只持有同一 reply token', async (t) => {
  const database = firestoreTest(t)
  const first = openInbox(database)
  const body = envelope([
    message,
    {
      ...message,
      type: 'postback',
      postback: { data: entry.postback },
      source: { type: 'user' },
      replyToken: 'reply-2',
      webhookEventId: 'event-2',
    },
  ])
  await Promise.all(
    [1, 2].map(() =>
      receive(request(body), 'secret', [entry], (batch) => first.accept(batch, 100)),
    ),
  )
  const interrupted = (await first.claim(100))!
  assert.equal(interrupted.token, 'reply-1')
  const next = openInbox(database)
  const second = (await next.claim(101))!
  assert.deepEqual(second.message, { type: 'text', text: url })
  await next.finish(second, 'sent', () => 102)
  assert.equal(await next.claim(102), undefined)
  const recovered = (await next.claim(10100))!
  assert.equal(recovered.id, interrupted.id)
  await next.finish(interrupted, 'rejected', () => 10101)
  await next.finish(recovered, 'sent', () => 10101)
  assert.equal(await next.claim(20200), undefined)
  await receive(request(body), 'secret', [entry], (batch) => next.accept(batch))
  assert.equal(await next.claim(), undefined)
})

void test('聊天只收到公開入口，過期工作停止投遞，選單以 URI 開啟相同入口', async (t) => {
  const queue = openInbox(firestoreTest(t))
  await receive(request(envelope([message])), 'secret', [entry], (batch) => queue.accept(batch))
  const delivered: Array<unknown> = []
  await processReply(queue, (token, content) =>
    Promise.try(() => {
      delivered.push([token, content])
    }),
  )
  assert.deepEqual(delivered, [['reply-1', { type: 'text', text: url }]])
  assert.equal(await processReply(queue, () => Promise.try(() => assert.fail())), false)
  const expired = { ...message, webhookEventId: 'old' }
  await receive(request(envelope([expired])), 'secret', [entry], (batch) => queue.accept(batch, 0))
  assert.equal(await queue.claim(), undefined)
  assert.deepEqual(
    menuDefinition(1, [{ type: 'uri', label: entry.text, uri: url }]).areas[0].action,
    {
      type: 'uri',
      label: '測試',
      uri: url,
    },
  )
})

void test('一對一文字提示帶確認 postback，群組維持公開回覆', async (t) => {
  const queue = openInbox(firestoreTest(t))
  const action = {
    ...entry,
    privatePostback: () => Promise.try(() => assert.fail('文字不能直接改變狀態')),
  }
  await receive(
    request(
      envelope([
        {
          ...message,
          source: { type: 'user', userId: 'me' },
          message: { type: 'text', text: entry.text },
        },
        { ...message, webhookEventId: 'group', replyToken: 'group-token' },
      ]),
    ),
    'secret',
    [action],
    (batch) => queue.accept(batch),
  )
  const delivered: Array<unknown> = []
  for (let i = 0; i < 2; i++)
    await processReply(queue, (token, content) =>
      Promise.try(() => {
        delivered.push([token, content.quickReply?.items?.[0]?.action])
      }),
    )
  assert.deepEqual(delivered, [
    ['reply-1', { type: 'postback', label: '確認', data: entry.postback }],
    ['group-token', undefined],
  ])
})

void test('Flex 回覆經 webhook、收件匣與 worker 保留 SDK 訊息內容', async (t) => {
  const queue = openInbox(firestoreTest(t))
  const flex = {
    type: 'flex',
    altText: '摘要',
    contents: {
      type: 'bubble',
      body: { type: 'box', layout: 'vertical', contents: [{ type: 'text', text: '摘要' }] },
    },
  } satisfies messagingApi.FlexMessage
  await receive(
    request(envelope([message])),
    'secret',
    [{ ...entry, publicReply: flex }],
    (batch) => queue.accept(batch),
  )
  const delivered: Array<unknown> = []
  await processReply(queue, (_token, content) =>
    Promise.try(() => {
      delivered.push(content)
    }),
  )
  assert.deepEqual(delivered, [flex])
})

void test('加入群組與成員加入各依事件及來源分派，重送只排一份回覆', async (t) => {
  const inbox = openInbox(firestoreTest(t))
  const entries: Array<ChatEntry> = [
    { event: 'join', conversations: ['group'], publicReply: '群組已連接' },
    { event: 'memberJoined', conversations: ['room'], publicReply: '歡迎成員' },
  ]
  const body = envelope([
    { ...message, type: 'join' },
    {
      ...message,
      type: 'memberJoined',
      source: { type: 'room' },
      webhookEventId: 'member',
      replyToken: 'room-token',
    },
    { ...message, type: 'memberJoined', webhookEventId: 'wrong-source' },
  ])
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await receive(request(body), 'secret', entries, (batch) =>
      inbox.accept(batch, 100),
    )
    assert.equal(response.status, 200)
  }
  for (const text of ['群組已連接', '歡迎成員']) {
    const job = (await inbox.claim(100))!
    assert.deepEqual(job.message, { type: 'text', text })
    await inbox.finish(job, 'sent', () => 101)
  }
  assert.equal(await inbox.claim(100), undefined)
})

void test('私人命令先去重並持久化；重啟後執行，逾時停止回覆但保留業務處理', async (t) => {
  const database = firestoreTest(t)
  let calls = 0
  const action: ChatEntry = {
    ...entry,
    operation: 'test.record',
    privatePostback(subject, ctx) {
      return Promise.try(() => {
        assert.equal(subject, 'member')
        assert.equal(ctx.eventId, 'event-1')
        calls++
        return '已完成'
      })
    },
  }
  const body = envelope([
    {
      ...message,
      type: 'postback',
      postback: { data: entry.postback },
      source: { type: 'user', userId: 'member' },
    },
  ])
  const first = openInbox(database)
  await Promise.all(
    [1, 2].map(() => receive(request(body), 'secret', [action], (batch) => first.accept(batch, 0))),
  )
  assert.equal(calls, 0)
  assert.ok(await first.claimCommand(0))
  const second = openInbox(database)
  assert.equal(await processCommand(second, [action]), true)
  assert.equal(await processCommand(second, [action]), false)
  assert.equal(calls, 1)
  assert.equal(await second.claim(), undefined)
})

void test('unsend 無 reply token 也能處理，事件不向聊天室投遞', async (t) => {
  const queue = openInbox(firestoreTest(t))
  const contexts: Array<unknown> = []
  const handler: ChatEntry = {
    operation: 'test.erase',
    event: 'unsend',
    conversations: ['group'],
    publicReply: '',
    onEvent: (context) =>
      Promise.try(() => {
        contexts.push(context)
      }),
  }
  const body = envelope([
    {
      mode: 'active',
      webhookEventId: 'u1',
      type: 'unsend',
      source: { type: 'group', groupId: 'g' },
      unsend: { messageId: 'm' },
    },
  ])
  await receive(request(body), 'secret', [handler], (batch) => queue.accept(batch))
  await processCommand(queue, [handler])
  assert.deepEqual(contexts, [
    {
      destination: 'channel',
      eventId: 'u1',
      conversation: 'group',
      sourceId: 'g',
      type: 'unsend',
      messageId: 'm',
    },
  ])
  assert.equal(await queue.claim(), undefined)
})

void test('背景事件先完成用例，之後只重試投遞；LINE Reply 不重跑用例', async (t) => {
  const queue = openInbox(firestoreTest(t))
  let calls = 0
  const handler: ChatEntry = {
    operation: 'test.follow',
    event: 'follow',
    conversations: ['user'],
    publicReply: '歡迎',
    delivery: 'reply',
    onEvent: () =>
      Promise.try(() => {
        calls++
      }),
  }
  const event = { ...message, type: 'follow', source: { type: 'user', userId: 'member' } }
  await receive(request(envelope([event])), 'secret', [handler], (batch) => queue.accept(batch))
  assert.equal(await queue.claim(), undefined)
  await processCommand(queue, [handler])
  await processReply(queue, () => {
    return Promise.reject(Error('transport'))
  })
  assert.equal(await processCommand(queue, [handler]), false)
  assert.deepEqual((await queue.claim(Date.now() + 10001))?.message, { type: 'text', text: '歡迎' })
  assert.equal(calls, 1)
})

void test('租約隔離過期 worker；達重試上限時只能按 channel 與事件 ID 重排', async (t) => {
  const queue = openInbox(firestoreTest(t))
  const handler: ChatEntry = {
    operation: 'test.follow',
    event: 'follow',
    conversations: ['user'],
    publicReply: '歡迎',
    delivery: 'reply',
    onEvent: async () => {},
  }
  const event = { ...message, type: 'follow', source: { type: 'user', userId: 'member' } }
  await receive(request(envelope([event])), 'secret', [handler], (batch) => queue.accept(batch, 0))
  const stale = (await queue.claimCommand(0))!
  await queue.renewCommand(stale, () => 30000)
  assert.equal(stale.available, 30000)
  assert.equal(await queue.completeCommand(stale, '逾時', 30000), false)
  for (let attempt = 1; attempt < 8; attempt++) {
    const job = (await queue.claimCommand(attempt * 30000))!
    await queue.failCommand(job, () => attempt * 30000 + 1)
  }
  await queue.completeCommand(stale, 'stale', 1)
  assert.equal(await queue.claimCommand(300000), undefined)
  assert.equal(await queue.retryFailed('wrong', event.webhookEventId), false)
  assert.equal(await queue.retryFailed('channel', event.webhookEventId, 300000), true)
  const retry = (await queue.claimCommand(300000))!
  assert.equal(retry.attempts, 1)
  await queue.completeCommand(retry, '完成', 300001)
  assert.equal(await queue.claim(300001), undefined)
})

void test('私人 postback 的 Push 只投給已驗證來源，命令與出站工作原子交接', async (t) => {
  const db = firestoreTest(t)
  const inbox = openInbox(db)
  const actor = 'U' + '1'.repeat(32)
  let captured: unknown
  const cmd: ChatEntry = {
    ...entry,
    operation: 'fixture.record',
    delivery: 'push',
    privatePostback(subject, context) {
      return Promise.try(() => {
        assert.equal(subject, actor)
        captured = context.params
        return '完成'
      })
    },
  }
  const event = {
    ...message,
    type: 'postback',
    postback: { data: entry.postback, params: { date: '2026-12-10' } },
    source: { type: 'user', userId: actor },
    replyToken: undefined,
  }
  const accept = () =>
    receive(request(envelope([event])), 'secret', [cmd], (batch) => inbox.accept(batch))
  await accept()
  await accept()
  await processCommand(inbox, [cmd])
  assert.deepEqual(captured, { date: '2026-12-10' })
  assert.equal(await processCommand(inbox, [cmd]), false)
  assert.deepEqual((await deliveryOutbox(db).claim())?.delivery, {
    method: 'pushMessage',
    request: { to: actor, messages: [{ type: 'text', text: '完成' }] },
  })
  assert.equal(await inbox.claim(), undefined)
})

void test('媒體 webhook 依訊息類型分派並傳入媒體與已讀 token', async (t) => {
  const inbox = openInbox(firestoreTest(t))
  let called = 0
  const photo: ChatEntry = {
    conversations: ['user'],
    event: 'message',
    operation: 'fixture.photo',
    messageType: 'image',
    publicReply: '',
    onEvent(context) {
      return Promise.try(() => {
        called++
        assert.equal(context.messageId, 'm1')
        assert.equal(context.detail?.type, 'image')
        assert.equal(context.readToken, 'read')
      })
    },
  }
  const image = {
    ...message,
    source: { type: 'user', userId: 'member' },
    message: { type: 'image', id: 'm1', markAsReadToken: 'read' },
  }
  assert.equal(
    (
      await receive(
        request(
          envelope([
            image,
            { ...image, message: { id: 'other', type: 'video' } },
            { ...image, source: { type: 'group', groupId: 'group' } },
          ]),
        ),
        'secret',
        [photo],
        (batch) => inbox.accept(batch),
      )
    ).status,
    200,
  )
  await processCommand(inbox, [photo])
  assert.equal(called, 1)
  assert.equal(await processCommand(inbox, [photo]), false)
})

void test('持久收件先於即時群組處理，群組處理失敗後重送不重複入列', async (t) => {
  const inbox = openInbox(firestoreTest(t))
  const body = envelope([
    {
      ...message,
      webhookEventId: 'group-event',
      message: { ...message.message, text: '@Bot 查詢群組 ID' },
    },
    {
      ...message,
      source: { type: 'user', userId: 'user' },
      message: { type: 'text', text: entry.text },
    },
  ])
  const accept = () =>
    receive(
      request(body),
      'secret',
      [entry],
      (batch) => inbox.accept(batch),
      () => {
        return Promise.reject(new Error('group operation failed'))
      },
    )
  await assert.rejects(accept, /group operation failed/)
  await assert.rejects(accept, /group operation failed/)
  const job = await inbox.claim()
  assert.ok(job)
  await inbox.finish(job, 'sent')
  assert.equal(await inbox.claim(), undefined)
})

void test('工作已提交後交談處理失敗，重送會重入交談處理且只保留一筆工作', async (t) => {
  const db = firestoreTest(t)
  const body = envelope([message])
  const accept = (batch: Parameters<ReturnType<typeof openInbox>['accept']>[0]) =>
    openInbox(db).accept(batch)
  await assert.rejects(
    receive(request(body), 'secret', [entry], accept, undefined, () => {
      return Promise.reject(new Error('交談交易中斷'))
    }),
    /交談交易中斷/,
  )
  const committed = await db.collection('lineJobs').get()
  assert.equal(committed.size, 1)

  let resumed = 0
  const response = await receive(request(body), 'secret', [entry], accept, undefined, () =>
    Promise.try(() => {
      resumed += 1
    }),
  )
  assert.equal(response.status, 200)
  assert.equal(resumed, 1)
  const recovered = await db.collection('lineJobs').get()
  assert.deepEqual(
    recovered.docs.map((doc) => doc.id),
    committed.docs.map((doc) => doc.id),
  )
})

void test('驗簽後先提交離群，同批其他群組解析失敗或重送仍維持失效', async (t) => {
  const db = firestoreTest(t)
  const groupId = 'C' + 'b'.repeat(32)
  const ts = Date.now()
  const body = envelope([
    { ...message, source: { type: 'group', groupId: 'C' + 'a'.repeat(32) } },
    { type: 'leave', source: { type: 'group', groupId }, timestamp: ts, mode: 'active' },
  ])
  const departed = db.collection('lineGroupDepartures').doc(groupId)
  const bindings = lineGroupBindings(db)
  const deliver = (req: Request) =>
    receive(
      req,
      'secret',
      [],
      async () => {},
      (payload) =>
        handleGroupEvents(payload, '查詢群組 ID', {
          identify: async () => {},
          leave: bindings.leave.bind(bindings),
        }),
      async () => {
        assert.equal((await departed.get()).get('timestamp'), ts)
        throw Error('媒體暫不可用')
      },
    )
  assert.equal((await deliver(request(body, 'other'))).status, 403)
  assert.equal((await departed.get()).exists, false)
  for (let i = 0; i < 2; i++) await assert.rejects(deliver(request(body)), /媒體暫不可用/)
  assert.equal((await departed.get()).get('timestamp'), ts)
})

void test('跨群附件失敗前已完成 @Bot 查核，重送沿用同一筆查核', async (t) => {
  const db = firestoreTest(t)
  const bindings = lineGroupBindings(db)
  const groupId = 'C' + '1'.repeat(32)
  const userId = 'U' + '2'.repeat(32)
  const lookup = {
    ...message,
    timestamp: Date.now(),
    source: { type: 'group', groupId, userId },
    message: { ...message.message, text: '@Bot 查詢群組 ID' },
  }
  const pdf = {
    ...lookup,
    source: { ...lookup.source, groupId: 'C' + '3'.repeat(32) },
    message: { type: 'file', fileName: 'sample.pdf' },
  }
  let attempts = 0
  const order: Array<string> = []
  const send = () =>
    receive(
      request(envelope([pdf, lookup])),
      'secret',
      [],
      () => {},
      (payload) =>
        handleGroupEvents(payload, '查詢群組 ID', {
          async identify(group, user, timestamp) {
            await bindings.identify(user, group, timestamp)
            order.push('identify')
          },
          leave: bindings.leave.bind(bindings),
        }),
      () =>
        Promise.try(() => {
          order.push('collect')
          return () =>
            Promise.try(() => {
              order.push('parse')
              if (++attempts === 1) throw Error('503')
            })
        }),
    )
  await assert.rejects(send(), /503/)
  assert.equal((await send()).status, 200)
  assert.deepEqual(order, ['collect', 'identify', 'parse', 'collect', 'identify', 'parse'])
  assert.equal((await db.collection('lineGroupLookups').get()).size, 1)
})

void test('reply replay cannot turn earlier unconfirmed acceptance into a definite rejection or expiry', async (t) => {
  const { HTTPFetchError } = await import('@line/bot-sdk')
  const db = firestoreTest(t)
  const queue = openInbox(db)
  const stage = (eventId: string, at: number) =>
    db.runTransaction((tx) =>
      Promise.try(() =>
        queue.stageReply(
          tx,
          'channel',
          eventId,
          'token-' + eventId,
          { type: 'text', text: 'fixture' },
          at,
        ),
      ),
    )
  const invalid = () => {
    throw new HTTPFetchError('fixture', {
      status: 400,
      statusText: '',
      headers: new Headers(),
      body: '',
    })
  }
  const warnings = t.mock.method(console, 'warn', () => {})
  const unknown = () => {
    throw Object.assign(Error('transport unconfirmed'), { name: 'private-token' })
  }
  const first = await stage('definite', Date.now())
  await processReply(queue, () => Promise.try(() => invalid()), first)
  assert.equal((await db.doc('lineJobs/' + first).get()).get('state'), 'rejected')
  const replay = await stage('replayed', Date.now())
  await processReply(queue, () => Promise.try(() => unknown()), replay)
  await db.doc('lineJobs/' + replay).update({ available: Date.now() - 1 })
  await processReply(queue, () => Promise.try(() => invalid()), replay)
  assert.deepEqual(
    warnings.mock.calls.map((call) => call.arguments),
    [
      ['LINE reply failed', first, 400],
      ['LINE reply failed', replay, 'unknown'],
      ['LINE reply failed', replay, 400],
    ],
  )
  const ambiguous = await db.doc('lineJobs/' + replay).get()
  assert.equal(ambiguous.get('state'), 'unconfirmed')
  assert.equal(ambiguous.get('token'), null)
  const expired = await stage('expiry', Date.now())
  await processReply(queue, () => Promise.try(() => unknown()), expired)
  assert.equal(await queue.claim(Date.now() + 60_000, expired), undefined)
  assert.equal((await db.doc('lineJobs/' + expired).get()).get('state'), 'unconfirmed')
  const never = await stage('never', 0)
  assert.equal(await queue.claim(Date.now(), never), undefined)
  assert.equal((await db.doc('lineJobs/' + never).get()).get('state'), 'expired')
})

void test('a full page of expired replies is progress and does not hide the next valid reply', async (t) => {
  const inbox = openInbox(firestoreTest(t))
  const batch = (n: number) => ({
    destination: 'channel',
    ignored: 0,
    jobs: Array.from({ length: n }, (_, i) => ({
      eventId: n + '-' + i,
      token: 'token-' + n,
      message: { type: 'text' as const, text: 'test' },
    })),
  })
  await inbox.accept(batch(20), 0)
  await inbox.accept(batch(1), 60_000)
  const sent: Array<string> = []
  const step = () =>
    processReply(
      inbox,
      (token) =>
        Promise.try(() => {
          sent.push(token)
        }),
      undefined,
      () => 60_000,
    )
  assert.equal(await step(), true)
  assert.deepEqual(sent, [])
  assert.equal(await step(), true)
  assert.deepEqual(sent, ['token-1'])
  assert.equal(await step(), false)
})

void test('reply claim refreshes the token deadline after reading and before calling LINE', async (t) => {
  const db = firestoreTest(t)
  const inbox = openInbox(db)
  await inbox.accept(
    {
      destination: 'bot',
      ignored: 0,
      jobs: [{ eventId: 'delayed', token: 't', message: { type: 'text', text: 'test' } }],
    },
    0,
  )
  const [doc] = (await db.collection('lineJobs').get()).docs
  let now = 54_999
  const delayed = {
    ...inbox,
    async claim(...args: Parameters<typeof inbox.claim>) {
      const job = await inbox.claim(...args)
      now = 55_000
      return job
    },
  }
  let sends = 0
  await processReply(
    delayed,
    () =>
      Promise.try(() => {
        sends++
      }),
    doc.id,
    () => now,
  )
  assert.equal(sends, 0)
  assert.equal((await doc.ref.get()).get('state'), 'expired')
  assert.equal(await inbox.claim(65_000, doc.id), undefined)
  assert.equal((await doc.ref.get()).get('token'), null)
})
