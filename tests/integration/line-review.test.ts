import test from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import type { messagingApi } from '@line/bot-sdk'
import { reviewEvent } from '../support/line-review.ts'
import { mockChannelSecret, mockSubject } from '../../mocks/config/mock-values.ts'
import { botToken } from '../../mocks/fixtures/line-api-fixtures.ts'
import { startPlatform } from '../../mocks/line/simulator/line-api-simulator.ts'
import { handleLineWebhook } from '../../src/bootstrap/operations/line-messaging/line-webhook.server.ts'
import { lineJobProcessor } from '../../src/bootstrap/operations/line-messaging/line-worker.server.ts'
import '../../mocks/firebase/require-emulators.ts'

void test('LINE Webhook → 審核員 YES → 交易提交、結果推播與雙方重讀', async (t) => {
  const channel = {
    destination: mockSubject,
    owner: 'U' + randomBytes(16).toString('hex'),
    reviewer: 'U' + randomBytes(16).toString('hex'),
  }
  const pushes: Array<{ to: string; message: messagingApi.TextMessage }> = []
  const replies: Array<string> = []
  const simulator = await startPlatform(
    false,
    (to, messages) => pushes.push({ to, message: messages[0] as messagingApi.TextMessage }),
    (_, messages) => replies.push((messages[0] as messagingApi.TextMessage).text),
  )
  t.after(simulator.close)
  const original = process.env
  process.env = {
    ...original,
    LINE_MOCK_PLATFORM_URL: simulator.baseURL,
    LINE_CHANNEL_ACCESS_TOKEN: botToken,
    LINE_CHANNEL_SECRET: mockChannelSecret,
    LINE_DEV_BOT_USER_ID: channel.destination,
    LINE_DEV_REVIEW_OWNER: channel.owner,
    LINE_DEV_REVIEWER: channel.reviewer,
  }
  t.after(() => {
    process.env = original
  })
  const send = (role: 'owner' | 'reviewer', data?: string, text?: string) =>
    reviewEvent(role, data, 'user', channel, text)
  const submit = send('owner')
  const invalid = submit.clone()
  invalid.headers.delete('x-line-signature')
  assert.equal((await handleLineWebhook(invalid)).status, 403)
  delete process.env.LINE_DEV_REVIEWER
  await handleLineWebhook(submit.clone())
  assert.equal(replies.length, 0)
  process.env.LINE_DEV_REVIEWER = channel.reviewer
  const worker = lineJobProcessor('outbox', [])
  await Promise.all([handleLineWebhook(submit.clone()), handleLineWebhook(submit.clone())])
  assert.equal(await worker(), true)
  assert.equal(pushes.length, 1)
  assert.equal(pushes[0].to, channel.reviewer)
  const [yes, no] = pushes[0].message.quickReply!.items!.map(({ action }) => {
    assert.ok(action?.type === 'postback' && action.data)
    return action.data
  })
  await handleLineWebhook(send('owner', yes))
  await handleLineWebhook(send('owner', undefined, '查詢進度'))
  assert.match(replies.at(-1)!, /等待人工審核/)
  await handleLineWebhook(send('reviewer', no))
  assert.equal(await worker(), true)
  assert.match(pushes[1].message.text, /未通過/)
  await handleLineWebhook(submit.clone())
  await handleLineWebhook(send('owner', undefined, '查詢進度'))
  assert.match(replies.at(-1)!, /未通過/)
  await handleLineWebhook(send('owner'))
  assert.equal(await worker(), true)
  const button = pushes[2].message.quickReply!.items![0].action
  assert.ok(button?.type === 'postback' && button.data)
  assert.notEqual(button.data, yes)
  await handleLineWebhook(send('reviewer', yes))
  await handleLineWebhook(send('owner', undefined, '查詢進度'))
  assert.match(replies.at(-1)!, /等待人工審核/)
  const decision = send('reviewer', button.data)
  await Promise.all([
    handleLineWebhook(decision.clone()),
    handleLineWebhook(send('reviewer', button.data)),
  ])
  await handleLineWebhook(send('reviewer', no))
  await handleLineWebhook(decision)
  await handleLineWebhook(submit)
  assert.equal(await worker(), true)
  assert.equal(await worker(), false)
  assert.equal(pushes.length, 4)
  assert.equal(pushes[3].to, channel.owner)
  assert.match(pushes[3].message.text, /核對通過/)
  for (const role of ['reviewer', 'owner'] as const) {
    const before: number = replies.length
    await handleLineWebhook(send(role, undefined, '查詢進度'))
    assert.equal(replies.length, before + 1)
    assert.match(replies.at(-1)!, /核對通過/)
  }

  // A queued prompt cannot be sent after the development assignment is removed.
  channel.owner = 'U' + randomBytes(16).toString('hex')
  process.env.LINE_DEV_REVIEW_OWNER = channel.owner
  await handleLineWebhook(send('owner'))
  delete process.env.LINE_DEV_REVIEWER
  assert.equal(await worker(), true)
  assert.equal(pushes.length, 4)
})
