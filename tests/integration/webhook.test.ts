import test from 'node:test'
import { firestoreTest } from '../support/firestore.ts'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { receive } from '../../src/integrations/line/messaging/webhook/receive.server.ts'
import { openInbox } from '../../src/integrations/line/messaging/inbox/inbox.server.ts'
import { processCommand, processReply } from '../../src/integrations/line/messaging/delivery/reply.server.ts'
import type { ChatEntry } from '../../src/integrations/line/messaging/events/events.ts'
import { featureMenu } from '../../src/integrations/line/messaging/rich-menu/rich-menu.ts'

const url = 'https://miniapp.line.me/123-example'
const entry = { text: '測試', postback: 'action=test', conversations: ['user','group'], publicReply: url } satisfies ChatEntry
const envelope = (events: unknown[]) => JSON.stringify({ destination: 'channel', events })
const message = { mode: 'active', type: 'message', source: { type: 'group' }, message: { type: 'text', text: entry.text },
  replyToken: 'reply-1', webhookEventId: 'event-1' }
function request(body: string, original = body) {
  const headers = { 'x-line-signature': createHmac('sha256', 'secret').update(original).digest('base64') }
  return new Request('https://app.test/api/line/webhook', { method: 'POST', body, headers })
}

test('驗簽先於解析，Verify、未知與 standby 不送訊息，持久化失敗可重送', async () => {
  for (const [req, status] of [
    [request('changed', envelope([])), 403], [new Request('https://app.test'), 403],
    [request('{'), 400], [request('{}'), 400], [request(envelope([])), 200],
    [request(envelope([{ ...message, mode: 'standby' }, { type: 'unknown' }, { ...message, replyToken: null }])), 200],
  ] as const) {
    assert.equal((await receive(req, 'secret', [entry], () => assert.fail())).status, status)
  }
  await assert.rejects(receive(request(envelope([message])), 'secret', [entry], () => { throw Error('disk full') }))
})

test('並行重送、批次、重啟及過期租約：每個事件只持有同一 reply token', async t => {
  const database = firestoreTest(t)
  const first = openInbox(database)
  const body = envelope([message, { ...message, type: 'postback', postback: { data: entry.postback },
    source: { type: 'user' }, replyToken: 'reply-2', webhookEventId: 'event-2' }])
  await Promise.all([1, 2].map(() => receive(request(body), 'secret', [entry], batch => first.accept(batch, 100))))
  const interrupted = (await first.claim(100))!
  assert.equal(interrupted.token, 'reply-1')
  const next = openInbox(database)
  const second = (await next.claim(101))!
  assert.deepEqual(second.message, { type: 'text', text: url })
  await next.finish(second, 'sent')
  assert.equal(await next.claim(102), undefined)
  const recovered = (await next.claim(10100))!
  assert.equal(recovered.id, interrupted.id)
  await next.finish(interrupted, 'rejected')
  await next.finish(recovered, 'sent')
  assert.equal(await next.claim(20200), undefined)
  await receive(request(body), 'secret', [entry], batch => next.accept(batch))
  assert.equal(await next.claim(), undefined)
})

test('聊天只收到公開入口，過期工作停止投遞，選單以 URI 開啟相同入口', async t => {
  const queue = openInbox(firestoreTest(t))
  await receive(request(envelope([message])), 'secret', [entry], batch => queue.accept(batch))
  const delivered: unknown[] = []
  await processReply(queue, async (token, content) => { delivered.push([token, content]) })
  assert.deepEqual(delivered, [['reply-1', { type: 'text', text: url }]])
  assert.equal(await processReply(queue, async () => assert.fail()), false)
  const expired = { ...message, webhookEventId: 'old' }
  await receive(request(envelope([expired])), 'secret', [entry], batch => queue.accept(batch, 0))
  assert.equal(await queue.claim(), undefined)
  assert.deepEqual(featureMenu([{ title: entry.text, uri: url }]).areas?.[0].action, { type: 'uri', label: '測試', uri: url })
})


test('一對一文字提示帶確認 postback，群組維持公開回覆', async t => {
  const queue = openInbox(firestoreTest(t))
  const action = { ...entry, privatePostback: async () => assert.fail('文字不能直接改變狀態') }
  await receive(request(envelope([
    { ...message, source: { type: 'user', userId: 'me' } },
    { ...message, webhookEventId: 'group', replyToken: 'group-token' },
  ])), 'secret', [action], batch => queue.accept(batch))
  const delivered: unknown[] = []
  for (let i=0; i<2; i++) await processReply(queue, async (token, content) => { delivered.push([token, content.quickReply?.items?.[0]?.action]) })
  assert.deepEqual(delivered, [['reply-1',{ type: 'postback', label: '確認', data: entry.postback }],['group-token',undefined]])
})

test('Flex 回覆經 webhook、收件匣與 worker 保留 SDK 訊息內容', async t => {
  const queue = openInbox(firestoreTest(t))
  const flex = { type: 'flex', altText: '摘要', contents: { type: 'bubble',
    body: { type: 'box', layout: 'vertical', contents: [{ type: 'text', text: '摘要' }] },
  } } satisfies import('@line/bot-sdk').messagingApi.FlexMessage
  await receive(request(envelope([message])), 'secret', [{ ...entry, publicReply: flex }], batch => queue.accept(batch))
  const delivered: unknown[] = []
  await processReply(queue, async (_token, content) => { delivered.push(content) })
  assert.deepEqual(delivered, [flex])
})

test('加入群組與成員加入各依事件及來源分派，重送只排一份回覆', async t => {
  const inbox = openInbox(firestoreTest(t))
  const entries: ChatEntry[] = [
    { event: 'join', conversations: ['group'], publicReply: '群組已連接' },
    { event: 'memberJoined', conversations: ['room'], publicReply: '歡迎成員' },
  ]
  const body = envelope([
    { ...message, type: 'join' },
    { ...message, type: 'memberJoined', source: { type: 'room' }, webhookEventId: 'member', replyToken: 'room-token' },
    { ...message, type: 'memberJoined', webhookEventId: 'wrong-source' },
  ])
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await receive(request(body), 'secret', entries, batch => inbox.accept(batch, 100))
    assert.equal(response.status, 200)
  }
  for (const text of ['群組已連接', '歡迎成員']) {
    const job = (await inbox.claim(100))!
    assert.deepEqual(job.message, { type: 'text', text })
    await inbox.finish(job, 'sent')
  }
  assert.equal(await inbox.claim(100), undefined)
})

test('私人命令先去重並持久化；重啟後執行，逾時停止回覆但保留業務處理', async t => {
  const database = firestoreTest(t)
  let calls = 0
  const action: ChatEntry = { ...entry, operation: 'test.record', async privatePostback(subject, ctx) {
    assert.equal(subject, 'member')
    assert.equal(ctx.eventId, 'event-1')
    calls++
    return '已完成'
  } }
  const body = envelope([{ ...message, type: 'postback', postback: { data: entry.postback },
    source: { type: 'user', userId: 'member' } }])
  const first = openInbox(database)
  await Promise.all([1, 2].map(() => receive(request(body), 'secret', [action], batch => first.accept(batch, 0))))
  assert.equal(calls, 0)
  assert.ok(await first.claimCommand(0))
  const second = openInbox(database)
  assert.equal(await processCommand(second, [action]), true)
  assert.equal(await processCommand(second, [action]), false)
  assert.equal(calls, 1)
  assert.equal(await second.claim(), undefined)
})

test('unsend 無 reply token 也能處理，事件不向聊天室投遞', async t => {
  const queue = openInbox(firestoreTest(t))
  const contexts: unknown[] = []
  const handler: ChatEntry = { operation: 'test.erase', event: 'unsend', conversations: ['group'],
    publicReply: '', onEvent: async context => { contexts.push(context) } }
  const body = envelope([{ mode: 'active', webhookEventId: 'u1', type: 'unsend',
    source: { type: 'group', groupId: 'g' }, unsend: { messageId: 'm' } }])
  await receive(request(body), 'secret', [handler], batch => queue.accept(batch))
  await processCommand(queue, [handler])
  assert.deepEqual(contexts, [{ destination: 'channel', eventId: 'u1', conversation: 'group', sourceId: 'g',
    type: 'unsend', messageId: 'm' }])
  assert.equal(await queue.claim(), undefined)
})

test('背景事件先完成用例，之後只重試投遞；LINE Reply 不重跑用例', async t => {
  const queue = openInbox(firestoreTest(t))
  let calls = 0
  const handler: ChatEntry = { operation: 'test.follow', event: 'follow', conversations: ['user'],
    publicReply: '歡迎', delivery: 'reply', onEvent: async () => { calls++ } }
  const event = { ...message, type: 'follow', source: { type: 'user', userId: 'member' } }
  await receive(request(envelope([event])), 'secret', [handler], batch => queue.accept(batch))
  assert.equal(await queue.claim(), undefined)
  await processCommand(queue, [handler])
  await processReply(queue, async () => { throw Error('transport') })
  assert.equal(await processCommand(queue, [handler]), false)
  assert.deepEqual((await queue.claim(Date.now()+10001))?.message, { type: 'text', text: '歡迎' })
  assert.equal(calls, 1)
})

test('租約隔離過期 worker；達重試上限時只能按 channel 與事件 ID 重排', async t => {
  const queue = openInbox(firestoreTest(t))
  const handler: ChatEntry = { operation: 'test.follow', event: 'follow', conversations: ['user'],
    publicReply: '歡迎', delivery: 'reply', onEvent: async () => {} }
  const event = { ...message, type: 'follow', source: { type: 'user', userId: 'member' } }
  await receive(request(envelope([event])), 'secret', [handler], batch => queue.accept(batch, 0))
  const stale = (await queue.claimCommand(0))!
  for (let attempt = 1; attempt < 8; attempt++) {
    const job = (await queue.claimCommand(attempt*30000))!
    await queue.failCommand(job)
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

test('私人 postback 的 Push 只投給已驗證來源，命令與出站工作原子交接', async t => {
  const inbox = openInbox(firestoreTest(t))
  const actor = 'U' + '1'.repeat(32)
  let captured: unknown
  const cmd: ChatEntry = { ...entry, operation: 'fixture.record', delivery: 'push',
    async privatePostback(subject, context) { assert.equal(subject, actor); captured = context.params; return '完成' } }
  const event = { ...message, type: 'postback', postback: { data: entry.postback, params: { date: '2026-12-10' } },
    source: { type: 'user', userId: actor }, replyToken: undefined }
  const accept = () => receive(request(envelope([event])), 'secret', [cmd], batch => inbox.accept(batch))
  await accept()
  await accept()
  await processCommand(inbox, [cmd])
  assert.deepEqual(captured, { date: '2026-12-10' })
  assert.equal(await processCommand(inbox, [cmd]), false)
  assert.deepEqual((await inbox.outbox.claim())?.delivery, { method: 'pushMessage', request: { to: actor, messages: [{ type: 'text', text: '完成' }] } })
  assert.equal(await inbox.claim(), undefined)
})

test('媒體 webhook 依訊息類型分派並傳入媒體與已讀 token', async t => {
  const inbox = openInbox(firestoreTest(t))
  let called = 0
  const photo: ChatEntry = { conversations: ['group'], event: 'message', operation: 'fixture.photo', messageType: 'image',
    publicReply: '', async onEvent(context) {
      called++
      assert.equal(context.messageId, 'm1')
      assert.equal(context.detail?.type, 'image')
      assert.equal(context.readToken, 'read')
    } }
  const image = { ...message, source: { type: 'group', groupId: 'group' }, markAsReadToken: 'read', message: { type: 'image', id: 'm1' } }
  assert.equal((await receive(request(envelope([image, { ...image, message: { id: 'other', type: 'video' } }])),
    'secret', [photo], batch => inbox.accept(batch))).status, 200)
  await processCommand(inbox, [photo])
  assert.equal(called, 1)
  assert.equal(await processCommand(inbox, [photo]), false)
})
