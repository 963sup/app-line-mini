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

void test('本人快捷打卡只派送已確認私聊綁定，重送與撤回不重複派送', async (t) => {
  const { adminFirestore } = await import('../../src/infrastructure/index.server.ts')
  const { lineIdentity } =
    await import('../../src/bootstrap/operations/account/line-identity.server.ts')
  const { performActivity } =
    await import('../../src/bootstrap/operations/repository/activity.server.ts')
  const { loginChannelId } =
    await import('../../src/infrastructure/integrations/line/login/config.server.ts')
  const { sendLineDelivery } =
    await import('../../src/bootstrap/operations/line-messaging/line-delivery.server.ts')
  const { maySendPrivateActivity } =
    await import('../../src/bootstrap/operations/repository/line-private-activity.server.ts')
  const db = adminFirestore()
  const channel = {
    destination: mockSubject,
    owner: 'U' + randomBytes(16).toString('hex'),
    reviewer: 'U' + randomBytes(16).toString('hex'),
  }
  const subject = await lineIdentity.registerVerifiedLineIdentity(loginChannelId(), channel.owner)
  const repositoryId = crypto.randomUUID()
  await db.doc('repositories/' + repositoryId).set({
    ownerId: subject,
    name: 'Private activity',
    nameKey: 'private activity',
    archived: false,
    ownerGeneration: 0,
  })
  const pushes: Array<{ to: string; message: messagingApi.TextMessage }> = []
  const simulator = await startPlatform(false, (to, messages) =>
    pushes.push({ to, message: messages[0] as messagingApi.TextMessage }),
  )
  t.after(simulator.close)
  const original = process.env
  process.env = {
    ...original,
    LINE_MOCK_PLATFORM_URL: simulator.baseURL,
    LINE_CHANNEL_ACCESS_TOKEN: botToken,
    LINE_CHANNEL_SECRET: mockChannelSecret,
  }
  t.after(() => {
    process.env = original
  })
  const preference = (text: string) => reviewEvent('owner', undefined, 'user', channel, text)
  const enable = preference('開啟本人通知')
  const invalid = enable.clone()
  invalid.headers.delete('x-line-signature')
  assert.equal((await handleLineWebhook(invalid)).status, 403)
  const base = {
    ownerId: subject,
    repositoryId,
    expectedSubject: subject,
    expectedOwnerGeneration: 0,
    notifySelf: true as const,
  }
  const checkIn = { ...base, action: 'check-in' as const, requestId: crypto.randomUUID() }
  const actor = { subject }
  assert.equal((await performActivity(actor, checkIn)).status, 'ok')
  assert.equal(await sendLineDelivery(db), false)
  await handleLineWebhook(enable.clone())
  const read = async () => {
    const result = await performActivity(actor, { ownerId: subject, repositoryId, action: 'list' })
    assert.ok(result.status === 'ok' && 'current' in result && result.current)
    return result.current.id
  }
  const checkout = {
    ...base,
    action: 'check-out' as const,
    requestId: crypto.randomUUID(),
    sessionId: await read(),
  }
  assert.equal((await performActivity(actor, checkout)).status, 'ok')
  assert.equal((await performActivity(actor, checkout)).status, 'ok')

  // A queued delivery depends on a matching source event, not on the guard text alone.
  const jobs = await db.collection('lineDeliveries').where('state', '==', 'pending').get()
  const prefix = 'private-activity:'
  const guard = jobs.docs
    .map((job) => job.get('guard') as string | undefined)
    .find((value) => value?.startsWith(prefix) && value.includes(repositoryId))
  assert.ok(guard)
  const [guardRepository, eventId, observedAt] = JSON.parse(guard.slice(prefix.length)) as [
    string,
    string,
    number,
  ]
  assert.equal(guardRepository, repositoryId)
  assert.equal(await maySendPrivateActivity(db, guard, channel.owner), true)
  assert.equal(await maySendPrivateActivity(db, guard, channel.reviewer), false)
  const events = db.collection('repositories').doc(repositoryId).collection('events')
  const originalEvent = (await events.doc(eventId).get()).data()
  assert.ok(originalEvent)
  const otherId = randomBytes(32).toString('hex')
  const otherGuard = prefix + JSON.stringify([repositoryId, otherId, observedAt])
  assert.equal(await maySendPrivateActivity(db, otherGuard, channel.owner), false)
  const other = events.doc(otherId)
  // Mismatched inner identity, wrong source and unrelated event kind are all denied.
  for (const overrides of [
    { id: eventId },
    { id: otherId, repositoryId: crypto.randomUUID() },
    { id: otherId, type: 'issue.closed' },
  ]) {
    await other.set({ ...originalEvent, ...overrides })
    assert.equal(await maySendPrivateActivity(db, otherGuard, channel.owner), false)
  }
  await other.delete()
  assert.equal(await sendLineDelivery(db), true)
  assert.equal(pushes.length, 1)
  assert.equal(pushes[0].to, channel.owner)
  assert.match(pushes[0].message.text, /簽退成功/)
  assert.match(pushes[0].message.text, new RegExp(repositoryId))
  assert.equal(await sendLineDelivery(db), false)
  assert.equal(
    (await performActivity(actor, { ...checkIn, requestId: crypto.randomUUID() })).status,
    'ok',
  )
  await handleLineWebhook(preference('關閉本人通知'))
  assert.equal(await sendLineDelivery(db), true)
  assert.equal(pushes.length, 1)
  assert.equal(await sendLineDelivery(db), false)
  // A delayed enable cannot restore a later disable. A normal non-shortcut check-out never sends.
  await handleLineWebhook(enable)
  const noNotify = {
    ...checkout,
    requestId: crypto.randomUUID(),
    sessionId: await read(),
  }
  assert.equal((await performActivity(actor, noNotify)).status, 'ok')
  assert.equal(await sendLineDelivery(db), false)
  await handleLineWebhook(preference('開啟本人通知'))
  const ordinary = { ...checkIn, notifySelf: undefined, requestId: crypto.randomUUID() }
  assert.equal((await performActivity(actor, ordinary)).status, 'ok')
  assert.equal(await sendLineDelivery(db), false)
})
