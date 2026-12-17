import { scopedMockIdentities } from '../../mocks/config/mock-values.ts'
import { firestoreTest } from '../support/firestore.ts'
import test from 'node:test'
import type { TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { HTTPFetchError, LineBotClient } from '@line/bot-sdk'
import { startPlatform } from '../../mocks/line/simulator/line-api-simulator.ts'
import {
  botToken,
  groupId as fixtureGroupId,
  liffAdminToken,
  messages,
  miniAppToken,
  templateName,
  userAccessToken,
  userId,
} from '../../mocks/fixtures/line-api-fixtures.ts'
import { serviceMessages } from '../../src/infrastructure/integrations/line/mini-app/service-message/client.server.ts'

async function startLineFixtures(t: TestContext) {
  const fixture = await startPlatform()
  const previous = process.env.LINE_MOCK_PLATFORM_URL
  process.env.LINE_MOCK_PLATFORM_URL = fixture.baseURL
  t.after(async () => {
    if (previous === undefined) delete process.env.LINE_MOCK_PLATFORM_URL
    else process.env.LINE_MOCK_PLATFORM_URL = previous
    await fixture.close()
  })
  return fixture.baseURL
}

function messagingClient(origin: string) {
  return LineBotClient.fromChannelAccessToken({
    channelAccessToken: botToken,
    apiBaseURL: origin,
    dataApiBaseURL: origin,
    managerBaseURL: origin,
  })
}

void test('Messaging SDK uses the local HTTP simulator', async (t) => {
  const bot = messagingClient(await startLineFixtures(t))
  const status = (code: number) => (error: unknown) =>
    error instanceof HTTPFetchError && error.status === code
  const key = randomUUID()
  assert.equal((await bot.pushMessage({ to: userId, messages }, key)).sentMessages.length, 1)
  await assert.rejects(bot.pushMessage({ to: userId, messages }, key), status(409))
  assert.equal((await bot.replyMessage({ replyToken: 'r', messages })).sentMessages.length, 1)
  await assert.rejects(bot.replyMessage({ replyToken: 'r', messages }), status(400))
  await bot.multicast({ to: [userId], messages }, randomUUID())
  await bot.narrowcast({ messages }, randomUUID())
  await bot.broadcast({ messages }, randomUUID())
  assert.equal((await bot.getProfile(userId)).userId, userId)
  assert.equal((await bot.getBotInfo()).basicId, '@fixture')
  assert.equal((await bot.getMessageQuota()).type, 'limited')
  assert.equal((await bot.getMessageQuotaConsumption()).totalUsage, 4)
})

void test('MINI App issues, rotates and exhausts the scoped service notification token', async (t) => {
  await startLineFixtures(t)
  const api = serviceMessages(miniAppToken)
  await assert.rejects(serviceMessages(botToken).issueNotificationToken(userAccessToken), /401/)
  await assert.rejects(api.issueNotificationToken('expired'), /401/)
  let session = await api.issueNotificationToken(userAccessToken)
  await assert.rejects(api.sendServiceMessage(session.notificationToken, 'unknown', {}), /403/)
  for (let count = 4; count >= 0; count--) {
    const previous = session
    session = await api.sendServiceMessage(previous.notificationToken, templateName, {})
    assert.equal(session.remainingCount, count)
    assert.equal(session.sessionId, previous.sessionId)
    await assert.rejects(
      api.sendServiceMessage(previous.notificationToken, templateName, {}),
      /401/,
    )
  }
  assert.equal(session.expiresIn, 0)
})

void test('SDK menu publishing, aliases and personal assignments share simulator state', async (t) => {
  const bot = messagingClient(await startLineFixtures(t))
  const { menuDefinition } =
    await import('../../src/infrastructure/integrations/line/messaging/rich-menu/grid.ts')
  const { publishGrid } =
    await import('../../src/infrastructure/integrations/line/messaging/rich-menu/publish-grid.server.ts')
  const menu = menuDefinition(1, [{ type: 'uri', label: '入口', uri: 'https://example.test' }])
  const image = Buffer.from('fixture')
  await publishGrid(bot, bot, menu, image)
  await publishGrid(bot, bot, menu, image)
  const { richMenuId } = await bot.getDefaultRichMenuId()
  assert.equal((await bot.getRichMenuList()).richmenus.length, 1)
  const { buffer } = await import('node:stream/consumers')
  assert.deepEqual(await buffer(await bot.getRichMenuImage(richMenuId)), image)
  await bot.linkRichMenuIdToUser(userId, richMenuId)
  assert.equal((await bot.getRichMenuIdOfUser(userId)).richMenuId, richMenuId)
  const alias = { richMenuAliasId: 'fixture', richMenuId }
  await bot.createRichMenuAlias(alias)
  await bot.updateRichMenuAlias(alias.richMenuAliasId, { richMenuId })
  assert.deepEqual(await bot.getRichMenuAlias('fixture'), alias)
  assert.deepEqual((await bot.getRichMenuAliasList()).aliases, [alias])
  await bot.deleteRichMenuAlias('fixture')
  await bot.unlinkRichMenuIdFromUser(userId)
  await bot.cancelDefaultRichMenu()
  await bot.deleteRichMenu(richMenuId)
  assert.deepEqual((await bot.getRichMenuList()).richmenus, [])
  for (const validate of [
    'validateReply',
    'validatePush',
    'validateMulticast',
    'validateNarrowcast',
    'validateBroadcast',
  ] as const) {
    await bot[validate]({ messages })
    await assert.rejects(bot[validate]({ messages: [] }))
  }
})

void test('LINE chat context, media, webhook settings and narrowcast progress', async (t) => {
  const bot = messagingClient(await startLineFixtures(t))
  const { groupId, roomId, messageId, content, readToken } =
    await import('../../mocks/fixtures/line-api-fixtures.ts')
  assert.deepEqual((await bot.getFollowers()).userIds, [userId])
  assert.equal((await bot.getGroupSummary(groupId)).groupId, groupId)
  assert.equal((await bot.getGroupMemberCount(groupId)).count, 1)
  assert.equal((await bot.getRoomMemberCount(roomId)).count, 1)
  assert.deepEqual((await bot.getGroupMembersIds(groupId)).memberIds, [userId])
  assert.deepEqual((await bot.getRoomMembersIds(roomId)).memberIds, [userId])
  assert.equal((await bot.getGroupMemberProfile(groupId, userId)).userId, userId)
  assert.equal((await bot.getRoomMemberProfile(roomId, userId)).userId, userId)
  const { buffer } = await import('node:stream/consumers')
  assert.deepEqual(await buffer(await bot.getMessageContent(messageId)), content)
  assert.deepEqual(await buffer(await bot.getMessageContentPreview(messageId)), content)
  assert.equal((await bot.getMessageContentTranscodingByMessageId(messageId)).status, 'succeeded')
  await bot.showLoadingAnimation({ chatId: userId, loadingSeconds: 5 })
  await bot.markMessagesAsReadByToken({ markAsReadToken: readToken })
  await bot.setWebhookEndpoint({ endpoint: 'https://fixture.test/receive' })
  assert.equal((await bot.getWebhookEndpoint()).endpoint, 'https://fixture.test/receive')
  const { httpResponse } = await bot.narrowcastWithHttpInfo({ messages }, randomUUID())
  assert.equal(
    (await bot.getNarrowcastProgress(httpResponse.headers.get('x-line-request-id')!)).phase,
    'succeeded',
  )
})

void test('insight and account linking use official client methods', async (t) => {
  const bot = messagingClient(await startLineFixtures(t))
  await bot.broadcast({ messages }, randomUUID())
  assert.equal((await bot.getNumberOfMessageDeliveries('20260101')).apiBroadcast, 1)
  assert.equal((await bot.getNumberOfFollowers('20260101')).followers, 1)
  assert.equal((await bot.getFriendsDemographics()).available, false)
  assert.ok((await bot.issueLinkToken(userId)).linkToken)
})

void test('an SDK audience can be populated, inspected, renamed and removed', async (t) => {
  const bot = messagingClient(await startLineFixtures(t))
  const { audienceGroupId } = await bot.createAudienceGroup({
    description: 'fixture',
    audiences: [{ id: userId }],
  })
  assert.ok(audienceGroupId)
  await bot.addAudienceToAudienceGroup({
    audienceGroupId,
    audiences: [{ id: userId }, { id: 'U' + '4'.repeat(32) }],
  })
  assert.equal((await bot.getAudienceData(audienceGroupId)).audienceGroup?.audienceCount, 2)
  await bot.updateAudienceGroupDescription(audienceGroupId, { description: 'renamed' })
  assert.equal((await bot.getAudienceGroups(1, 'renamed')).totalCount, 1)
  await bot.deleteAudienceGroup(audienceGroupId)
  await assert.rejects(bot.getAudienceData(audienceGroupId))
})

void test('durable outbound delivery survives a crash after LINE accepts the first attempt', async (t) => {
  const { processDelivery } =
    await import('../../src/bootstrap/operations/line-messaging/line-delivery.server.ts')
  const { deliveryOutbox } =
    await import('../../src/infrastructure/integrations/line/messaging/delivery/outbox.server.ts')
  const database = firestoreTest(t)
  const bot = messagingClient(await startLineFixtures(t))
  const key = randomUUID()
  const first = deliveryOutbox(database)
  const job = { method: 'pushMessage', request: { to: userId, messages } } as const
  await first.enqueue(key, job, 0)
  await first.enqueue(key, job, 0)
  await assert.rejects(first.enqueue(key, { method: 'broadcast', request: { messages } }))
  assert.equal((await first.claim(0))?.key, key)
  await bot.pushMessage(job.request, key)
  const second = deliveryOutbox(database)
  assert.equal(await processDelivery(second, bot, 100), false)
  assert.equal(await processDelivery(second, bot, 30000), true)
  assert.equal(await second.status(key), 'accepted')
  assert.equal((await bot.getMessageQuotaConsumption()).totalUsage, 1)
  const expired = randomUUID()
  await second.enqueue(expired, job, 0)
  await second.claim(0)
  assert.equal(await processDelivery(second, bot, 86400000), false)
  assert.equal(await second.status(expired), 'expired')
})

for (const expired of [20, 21, 40]) {
  void test(`outbox advances past ${expired} expired attempts without replaying them`, async (t) => {
    const { processDelivery } =
      await import('../../src/bootstrap/operations/line-messaging/line-delivery.server.ts')
    const { deliveryOutbox } =
      await import('../../src/infrastructure/integrations/line/messaging/delivery/outbox.server.ts')
    const db = firestoreTest(t)
    const queue = deliveryOutbox(db)
    const bot = messagingClient(await startLineFixtures(t))
    const records = db.collection('lineDeliveries')
    const batch = db.batch()
    const old = Array.from({ length: expired }, () => records.doc(randomUUID()))
    for (const [i, ref] of old.entries())
      batch.create(ref, {
        state: 'pending',
        available: 30000,
        firstAttempt: 0,
        attempts: 1,
        fingerprint: i % 2 ? 'previous-attempt' : null,
      })
    await batch.commit()
    const key = randomUUID()
    const now = 86400000
    await queue.enqueue(key, { method: 'pushMessage', request: { to: userId, messages } }, now)
    assert.equal(await processDelivery(queue, bot, now), true)
    if (expired > 20) {
      assert.equal(await queue.status(key), 'pending')
      assert.equal((await bot.getMessageQuotaConsumption()).totalUsage, 0)
      assert.equal(await processDelivery(queue, bot, now), true)
    }
    assert.equal(await queue.status(key), 'accepted')
    assert.equal(await processDelivery(queue, bot, now), false)
    assert.equal((await bot.getMessageQuotaConsumption()).totalUsage, 1)
    for (const [i, doc] of (await db.getAll(...old)).entries())
      assert.equal(doc.get('state'), i % 2 ? 'unconfirmed' : 'expired')
  })
}

void test('concurrent outbox consumers claim one lease and cannot settle a superseded attempt', async (t) => {
  const { deliveryOutbox } =
    await import('../../src/infrastructure/integrations/line/messaging/delivery/outbox.server.ts')
  const queue = deliveryOutbox(firestoreTest(t))
  const key = randomUUID()
  await queue.enqueue(key, { method: 'pushMessage', request: { to: userId, messages } }, 0)
  const claims = await Promise.all([queue.claim(0), queue.claim(0)])
  assert.deepEqual(
    claims.filter(Boolean).map((job) => job?.key),
    [key],
  )
  assert.equal((await queue.claim(30000))?.attempts, 2)
  await queue.settle(key, 1, 'accepted', () => 30001)
  assert.equal(await queue.status(key), 'pending')
  await queue.settle(key, 2, 'accepted', () => 30002)
  assert.equal(await queue.status(key), 'accepted')
})

void test('bulk rich menu and uploaded audiences use SDK binary and JSON endpoints', async (t) => {
  const bot = messagingClient(await startLineFixtures(t))
  const { menuDefinition } =
    await import('../../src/infrastructure/integrations/line/messaging/rich-menu/grid.ts')
  const menu = await bot.createRichMenu(
    menuDefinition(1, [{ type: 'uri', label: 'fixture', uri: 'https://example.test' }]),
  )
  await bot.setRichMenuImage(menu.richMenuId, new Blob(['fixture'], { type: 'image/png' }))
  await bot.linkRichMenuIdToUsers({ ...menu, userIds: [userId] })
  await bot.unlinkRichMenuIdFromUsers({ userIds: [userId] })
  await bot.linkRichMenuIdToUsers({ ...menu, userIds: [userId] })
  const batch = { operations: [{ type: 'unlinkAll' as const }] }
  await bot.validateRichMenuBatchRequest(batch)
  const { httpResponse } = await bot.richMenuBatchWithHttpInfo(batch)
  assert.equal(
    (await bot.getRichMenuBatchProgress(httpResponse.headers.get('x-line-request-id')!)).phase,
    'succeeded',
  )
  await bot.richMenuBatch(batch)
  await assert.rejects(bot.getRichMenuIdOfUser(userId))
  const file = await bot.createAudienceForUploadingUserIds(new Blob([userId]), 'fixture')
  await bot.addUserIdsToAudience(new Blob([userId]), file.audienceGroupId)
  assert.equal((await bot.getAudienceData(file.audienceGroupId!)).audienceGroup?.audienceCount, 1)
  const { httpResponse: broadcast } = await bot.broadcastWithHttpInfo({ messages })
  const requestId = broadcast.headers.get('x-line-request-id')!
  assert.equal(
    (await bot.createImpBasedAudienceGroup({ description: 'impressions', requestId })).type,
    'IMP',
  )
  assert.equal(
    (await bot.createClickBasedAudienceGroup({ description: 'clicks', requestId })).type,
    'CLICK',
  )
  assert.equal((await bot.getSharedAudienceGroups(1)).totalCount, 0)
  await assert.rejects(bot.getSharedAudienceData(123))
})

void test('LIFF registration uses the Login channel and Bot diagnostics use the Messaging channel', async (t) => {
  const origin = await startLineFixtures(t)
  const { liff } = await import('@line/bot-sdk')
  const admin = new liff.LiffClient({
    channelAccessToken: liffAdminToken,
    baseURL: origin,
  })
  const { liffId } = await admin.addLIFFApp({ view: { type: 'full', url: 'https://fixture.test' } })
  await admin.updateLIFFApp(liffId, { description: 'updated' })
  assert.equal((await admin.getAllLIFFApps()).apps?.[0].description, 'updated')
  await admin.deleteLIFFApp(liffId)
  assert.deepEqual((await admin.getAllLIFFApps()).apps, [])
  const bot = messagingClient(origin)
  await assert.rejects(bot.getAllLIFFApps())
  assert.equal((await bot.testWebhookEndpoint()).success, true)
  const { httpResponse } = await bot.pushMessageWithHttpInfo({
    to: userId,
    messages,
    customAggregationUnits: ['fixture'],
  })
  const requestId = httpResponse.headers.get('x-line-request-id')!
  assert.equal((await bot.getMessageEvent(requestId)).overview?.requestId, requestId)
  assert.equal((await bot.getAggregationUnitUsage()).numOfCustomAggregationUnits, 1)
  assert.deepEqual((await bot.getAggregationUnitNameList()).customAggregationUnits, ['fixture'])
  const date = '20260101'
  assert.ok((await bot.getStatisticsPerUnit('fixture', date, date)).overview)
  assert.equal((await bot.getRichMenuInsightDaily('menu', date, date)).richMenuId, 'menu')
  assert.equal((await bot.getRichMenuInsightSummary('menu', date, date)).richMenuId, 'menu')
  assert.equal((await bot.getNumberOfSentPushMessages(date)).success, 1)
  for (const method of [
    'getNumberOfSentBroadcastMessages',
    'getNumberOfSentMulticastMessages',
    'getNumberOfSentReplyMessages',
  ] as const)
    assert.equal((await bot[method](date)).success, 0)
  const { groupId, roomId } = await import('../../mocks/fixtures/line-api-fixtures.ts')
  await bot.leaveGroup(groupId)
  await bot.leaveRoom(roomId)
  await assert.rejects(bot.getGroupSummary(groupId))
  await assert.rejects(bot.getRoomMemberCount(roomId))
})

void test('channel token issuance, verification, key discovery and revocation', async (t) => {
  const origin = await startLineFixtures(t)
  const { channelAccessToken } = await import('@line/bot-sdk')
  const { channelId, channelSecret, clientAssertion } =
    await import('../../mocks/fixtures/line-api-fixtures.ts')
  const client = new channelAccessToken.ChannelAccessTokenClient({ baseURL: origin })
  const grant = 'client_credentials'
  const type = 'urn:ietf:params:oauth:client-assertion-type:jwt-bearer'
  const short = await client.issueChannelToken(grant, channelId, channelSecret)
  assert.equal((await client.verifyChannelToken(short.access_token)).client_id, channelId)
  await client.revokeChannelToken(short.access_token)
  await assert.rejects(client.verifyChannelToken(short.access_token))
  const jwt = await client.issueChannelTokenByJWT(grant, type, clientAssertion)
  assert.deepEqual(
    (await client.getsAllValidChannelAccessTokenKeyIds(type, clientAssertion)).kids,
    [jwt.key_id],
  )
  assert.equal((await client.verifyChannelTokenByJWT(jwt.access_token)).client_id, channelId)
  await client.revokeChannelTokenByJWT(channelId, channelSecret, jwt.access_token)
  await assert.rejects(client.verifyChannelTokenByJWT(jwt.access_token))
  assert.equal(
    (await client.issueStatelessChannelTokenByJWTAssertion(clientAssertion)).expires_in,
    900,
  )
  const stateless = await client.issueStatelessChannelTokenByClientSecret(channelId, channelSecret)
  assert.equal(
    (await serviceMessages(stateless.access_token).issueNotificationToken(userAccessToken))
      .remainingCount,
    5,
  )
  await assert.rejects(client.issueStatelessChannelTokenByClientSecret(channelId, 'invalid'))
})

void test('each installed Bot SDK operation has an explicit platform or product decision', async () => {
  const { default: families } = await import('../../mocks/fixtures/line-sdk-operations.json', {
    with: { type: 'json' },
  })
  const productMethods = [
    'closeCoupon',
    'createCoupon',
    'getCouponDetail',
    'listCoupon',
    'getJoinedMembershipUsers',
    'getMembershipList',
    'getMembershipSubscription',
    'getPNPMessageStatistics',
    'getPNPTemplatedMessageStatistics',
    'pushMessagesByPhone',
    'pushTemplatedMessagesByPhone',
    'markMessagesAsRead',
    'acquireChatControl',
    'detachModule',
    'getModules',
    'releaseChatControl',
    'attachModule',
    'missionStickerV3',
  ]
  const operations = (prototype: object) =>
    Object.getOwnPropertyNames(prototype)
      .filter((method) => method !== 'constructor' && !method.endsWith('WithHttpInfo'))
      .sort()
  const selected = [...families.bot, ...families.liffAdmin].filter(
    (method) => !method.endsWith('WithHttpInfo'),
  )
  assert.deepEqual(
    [...selected, ...productMethods].sort(),
    operations(Object.getPrototypeOf(LineBotClient.prototype)),
  )
  const { channelAccessToken } = await import('@line/bot-sdk')
  assert.deepEqual(
    [...families.channelToken].sort(),
    operations(channelAccessToken.ChannelAccessTokenClient.prototype),
  )
})

void test('managed service sessions authorize the subject and serialize rotation across connections', async (t) => {
  const { managedNotifications, notificationSessions } =
    await import('../../src/infrastructure/integrations/line/mini-app/service-message/notification-sessions.server.ts')
  const database = firestoreTest(t)
  await startLineFixtures(t)
  const api = managedNotifications(serviceMessages(miniAppToken), notificationSessions(database))
  await assert.rejects(api.startSession('other', userAccessToken))
  const receipt = await api.startSession(userId, userAccessToken)
  assert.ok(!('notificationToken' in receipt))
  const notify = (subject: string) =>
    api.notifySession(subject, receipt.sessionId, templateName, {})
  await assert.rejects(notify('other'))
  await assert.rejects(api.notifySession(userId, receipt.sessionId, 'missing-template', {}), /403/)
  const results = await Promise.allSettled([notify(userId), notify(userId)])
  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1)
  for (let remaining = 3; remaining >= 0; remaining--)
    assert.equal((await notify(userId)).remainingCount, remaining)
  await assert.rejects(notify(userId))
})

void test('bounded runtime client and official SDK interoperate on the same simulator retry key', async (t) => {
  const { runtimeMessagingClient, verifyRuntimeBotDestination } =
    await import('../../src/infrastructure/integrations/line/messaging/runtime-client.server.ts')
  const { acceptedLineRetry } =
    await import('../../src/infrastructure/integrations/line/messaging/delivery/retry-protocol.server.ts')
  const origin = await startLineFixtures(t)
  const previous = process.env.LINE_CHANNEL_ACCESS_TOKEN
  process.env.LINE_CHANNEL_ACCESS_TOKEN = botToken
  t.after(() => {
    if (previous === undefined) delete process.env.LINE_CHANNEL_ACCESS_TOKEN
    else process.env.LINE_CHANNEL_ACCESS_TOKEN = previous
  })
  const runtime = runtimeMessagingClient()
  const bot = messagingClient(origin)
  const key = randomUUID()
  const payload = { to: userId, messages }
  await runtime.pushMessage(payload, key)
  await assert.rejects(bot.pushMessage(payload, key), acceptedLineRetry)
  await assert.rejects(runtime.pushMessage(payload, key), acceptedLineRetry)
  assert.equal((await bot.getMessageQuotaConsumption()).totalUsage, 1)
  await verifyRuntimeBotDestination((await bot.getBotInfo()).userId)
  await runtime.replyMessage({ replyToken: 'runtime-fixture-reply', messages })
  await assert.rejects(
    runtime.replyMessage({ replyToken: 'runtime-fixture-reply', messages }),
    (error) => error instanceof HTTPFetchError && error.status === 400,
  )
})

void test('outbox retains an unproven retry conflict as unconfirmed', async (t) => {
  const { processDelivery } =
    await import('../../src/bootstrap/operations/line-messaging/line-delivery.server.ts')
  const { deliveryOutbox } =
    await import('../../src/infrastructure/integrations/line/messaging/delivery/outbox.server.ts')
  const { runtimeMessagingClient } =
    await import('../../src/infrastructure/integrations/line/messaging/runtime-client.server.ts')
  const db = firestoreTest(t)
  const previous = process.env.LINE_CHANNEL_ACCESS_TOKEN
  process.env.LINE_CHANNEL_ACCESS_TOKEN = 'fixture-token'
  t.after(() => {
    if (previous === undefined) delete process.env.LINE_CHANNEL_ACCESS_TOKEN
    else process.env.LINE_CHANNEL_ACCESS_TOKEN = previous
  })
  const queue = deliveryOutbox(db)
  const key = randomUUID()
  await queue.enqueue(key, { method: 'pushMessage', request: { to: userId, messages } }, Date.now())
  const fetch = t.mock.method(globalThis, 'fetch', () =>
    Promise.try(() => new Response(null, { status: 409 })),
  )
  try {
    assert.equal(await processDelivery(queue, runtimeMessagingClient()), true)
    assert.equal(fetch.mock.callCount(), 1)
    assert.equal(await queue.status(key), 'unconfirmed')
  } finally {
    fetch.mock.restore()
  }
})

void test('LINE rejects malformed retry keys before acceptance and preserves request IDs on replay', async (t) => {
  let accepted = 0
  const fixture = await startPlatform(false, () => {
    accepted++
  })
  t.after(() => fixture.close())
  const send = async (operation: string, key?: string) => {
    const response = await fetch(fixture.baseURL + '/v2/bot/message/' + operation, {
      method: 'POST',
      headers: {
        authorization: 'Bearer ' + botToken,
        'content-type': 'application/json',
        ...(key === undefined ? {} : { 'x-line-retry-key': key }),
      },
      body: JSON.stringify({ messages, to: operation === 'multicast' ? [userId] : userId }),
    })
    await response.text()
    return response
  }
  const key = randomUUID().toUpperCase()
  for (const op of ['push', 'multicast', 'broadcast', 'narrowcast']) {
    for (const invalid of [
      '',
      key.slice(1),
      key.replaceAll('-', ''),
      'G' + key.slice(1),
      key + '0',
      'invalid',
      'invalid',
    ]) {
      assert.equal((await send(op, invalid)).status, 400)
    }
  }
  assert.equal(accepted, 0)
  const bot = messagingClient(fixture.baseURL)
  assert.equal((await bot.getMessageQuotaConsumption()).totalUsage, 0)
  const first = await send('push', key)
  assert.equal(first.status, 200)
  const requestId = first.headers.get('x-line-request-id')
  assert.ok(requestId)
  const replay = await send('push', key)
  assert.equal(replay.status, 409)
  assert.equal(replay.headers.get('x-line-accepted-request-id'), requestId)
  assert.equal((await send('push')).status, 200)
  assert.equal(accepted, 2)
  assert.equal((await bot.getMessageQuotaConsumption()).totalUsage, 2)
})

void test('Push retries preserve the original receipt until the 24-hour boundary', async (t) => {
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  let deliveries = 0
  const fixture = await startPlatform(false, () => {
    deliveries++
  })
  t.after(() => fixture.close())
  const key = randomUUID()
  const batch = [
    ...messages,
    { type: 'audio', originalContentUrl: 'https://example.test/a.m4a', duration: 1000 },
    {
      type: 'image',
      originalContentUrl: 'https://example.test/i.png',
      previewImageUrl: 'https://example.test/p.png',
    },
  ]
  const push = async () => {
    const r = await fetch(fixture.baseURL + '/v2/bot/message/push', {
      method: 'POST',
      headers: {
        authorization: 'Bearer ' + botToken,
        'content-type': 'application/json',
        'x-line-retry-key': key,
      },
      body: JSON.stringify({ to: userId, messages: batch }),
    })
    return {
      status: r.status,
      id: r.headers.get('x-line-request-id'),
      accepted: r.headers.get('x-line-accepted-request-id'),
      sent: (await r.json()).sentMessages,
    }
  }
  const first = await push()
  assert.equal(first.status, 200)
  assert.ok(first.id)
  assert.equal(first.sent.length, batch.length)
  assert.ok(first.sent[0].id && first.sent[0].quoteToken)
  assert.ok(first.sent[1].id && !('quoteToken' in first.sent[1]))
  assert.ok(first.sent[2].id && first.sent[2].quoteToken)
  now += 86_399_999
  const replay = await push()
  assert.equal(replay.status, 409)
  assert.equal(replay.accepted, first.id)
  assert.deepEqual(replay.sent, first.sent)
  assert.equal(deliveries, 1)
  now++
  const next = await push()
  assert.equal(next.status, 200)
  assert.notEqual(next.id, first.id)
  assert.equal(deliveries, 2)
})

void test('Rejected sends leave quota, aggregation and retry keys untouched', async (t) => {
  const origin = await startLineFixtures(t)
  const bot = messagingClient(origin)
  const key = randomUUID()
  const rejects400 = (error: unknown) => error instanceof HTTPFetchError && error.status === 400
  const users = Array.from({ length: 501 }, (_, i) => 'U' + i.toString(16).padStart(32, '0'))
  for (const to of [[fixtureGroupId], users, []])
    await assert.rejects(bot.multicast({ to, messages }, key), rejects400)
  for (const units of [['bad name'], ['a', 'b'], ['a'.repeat(31)]])
    await assert.rejects(
      bot.pushMessage({ to: userId, messages, customAggregationUnits: units }, key),
      rejects400,
    )
  for (const text of ['', 'a'.repeat(5001)])
    await assert.rejects(
      bot.pushMessage({ to: userId, messages: [{ type: 'text', text }] }, key),
      rejects400,
    )
  const validate = async (message: object) => {
    const r = await fetch(origin + '/v2/bot/message/validate/push', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + botToken, 'content-type': 'application/json' },
      body: JSON.stringify({ messages: [message] }),
    })
    await r.text()
    return r.status
  }
  assert.equal(await validate({ type: 'text' }), 400)
  assert.equal(await validate({ type: 'text', text: 'a'.repeat(5001) }), 400)
  assert.equal(await validate({ type: 'text', text: 'a'.repeat(5000) }), 200)
  assert.equal((await bot.getMessageQuotaConsumption()).totalUsage, 0)
  assert.equal((await bot.getAggregationUnitUsage()).numOfCustomAggregationUnits, 0)
  await bot.multicast(
    { to: users.slice(0, 500), messages, customAggregationUnits: ['_'.repeat(30)] },
    key,
  )
  assert.equal((await bot.getMessageQuotaConsumption()).totalUsage, 500)
  assert.equal((await bot.getAggregationUnitUsage()).numOfCustomAggregationUnits, 1)
})

void test('Scoped identity can issue service tokens only for exact fixture access tokens', async (t) => {
  await startLineFixtures(t)
  const api = serviceMessages(miniAppToken)
  const { accessToken } = scopedMockIdentities('b'.repeat(28))[1]
  await assert.rejects(api.issueNotificationToken(accessToken + 'x'), /401/)
  const issued = await api.issueNotificationToken(accessToken)
  assert.ok(issued.notificationToken)
  assert.equal(issued.remainingCount, 5)
})

void test('inline sends cannot take over pending jobs or overwrite terminal outcomes', async (t) => {
  const { deliveryOutbox } =
    await import('../../src/infrastructure/integrations/line/messaging/delivery/outbox.server.ts')
  const outbox = deliveryOutbox(firestoreTest(t))
  const key = randomUUID()
  const delivery = { method: 'pushMessage', request: { to: userId, messages } } as const
  await outbox.enqueue(key, delivery, 0)
  assert.equal(await outbox.pin(key, delivery, 1), 'stop')
  assert.equal(await outbox.acceptInline(key, delivery), false)
  assert.equal(await outbox.status(key), 'pending')
  const inline = randomUUID()
  assert.equal(await outbox.pin(inline, delivery, 1), 'send')
  assert.equal(
    await outbox.acceptInline(inline, { method: 'broadcast', request: { messages } }),
    false,
  )
  assert.equal(await outbox.status(inline), 'inline-attempted')
  assert.equal(await outbox.pin(inline, undefined, 2), 'stop')
  assert.equal(await outbox.acceptInline(inline, delivery), false)
  assert.equal(await outbox.status(inline), 'unconfirmed')
})
