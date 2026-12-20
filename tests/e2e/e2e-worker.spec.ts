import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import '../../mocks/firebase/firebase-require-emulators.mock.ts'
import { startPlatform } from '../../mocks/line/simulator/line-api-simulator.mock.ts'
import { botToken, userId } from '../../mocks/fixtures/fixtures-line-api-fixtures.mock.ts'
import { adminFirestore } from '../../src/infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { openInbox } from '../../src/infrastructure/persistence/messaging/messaging-line-inbox.server.ts'
import { deliveryOutbox } from '../../src/infrastructure/persistence/messaging/messaging-line-outbox.server.ts'
import { selectEvents } from '../../src/infrastructure/integrations/line/messaging/events/line-events.protocol.ts'
import type { ChatEntry } from '../../src/infrastructure/integrations/line/messaging/events/line-events.protocol.ts'
import { processCommand } from '../../src/infrastructure/integrations/line/messaging/chat/line-command.server.ts'
import {
  lineReply,
  processReply,
} from '../../src/infrastructure/integrations/line/messaging/delivery/line-reply.server.ts'
import { runtimeMessagingClient } from '../../src/infrastructure/integrations/line/messaging/line-runtime-client.server.ts'
import { createLineDeliveryProcessor } from '../../src/contexts/communication/adapters/outbound/messaging/line/messaging-line-delivery.server.ts'
import { sendLinePush } from '../../src/infrastructure/integrations/line/messaging/delivery/line-push.server.ts'
import { linePushFailure } from '../../src/infrastructure/integrations/line/messaging/delivery/line-retry-protocol.server.ts'

test('inbox deduplicates batches and recovers a lost lease and a lost push acknowledgement', async () => {
  const db = adminFirestore()
  const inbox = openInbox(db)
  const outbox = deliveryOutbox(db)
  const pushes: Array<string> = []
  const replies: Array<string> = []
  const platform = await startPlatform(
    false,
    (_, __, key) => pushes.push(key),
    (token) => replies.push(token),
  )
  const prior = { ...process.env }
  try {
    process.env.LINE_MOCK_PLATFORM_URL = platform.baseURL
    process.env.LINE_CHANNEL_ACCESS_TOKEN = botToken
    const client = runtimeMessagingClient()
    // The deployed registration postback is inline. Exercise the durable port with a test-only command.
    const entries: Array<ChatEntry> = [
      {
        postback: 'fixture',
        conversations: ['user'],
        delivery: 'push',
        publicReply: 'ok',
        privatePostback: (_, ctx) => Promise.resolve(ctx.eventId),
      },
    ]
    const event = () => ({
      mode: 'active',
      type: 'postback',
      webhookEventId: randomUUID(),
      source: { type: 'user', userId },
      postback: { data: 'fixture' },
    })
    const a = event(),
      b = event()
    const submit = (events: Array<ReturnType<typeof event>>) => {
      const batch = selectEvents({ destination: userId, events }, entries)
      if (!batch) throw Error('Invalid fixture')
      expect(batch.jobs).toHaveLength(events.length)
      return inbox.accept(batch, Date.now() - 60000)
    }
    await Promise.all([submit([a, a, b]), submit([b, a])])
    const abandoned = await inbox.claimCommand(Date.now() - 45000)
    if (!abandoned) throw Error('Missing command')
    expect(await inbox.completeCommand(abandoned, 'stale')).toBe(false)
    for (const expected of [true, true, false])
      expect(await processCommand(inbox, entries)).toBe(expected)
    const delivery = createLineDeliveryProcessor(sendLinePush, linePushFailure)
    const now = Date.now() + 100
    const lost = {
      ...client,
      pushMessage: async (...args: Parameters<typeof client.pushMessage>) => {
        await client.pushMessage(...args)
        throw new Error('Timeout after acceptance')
      },
    }
    expect(await delivery(outbox, lost, now)).toBe(true)
    expect(pushes).toHaveLength(1)
    expect(await outbox.status(pushes[0])).toBe('pending')
    expect(await delivery(outbox, client, now)).toBe(true)
    expect(await delivery(outbox, client, now)).toBe(false)
    expect(await delivery(outbox, client, now + 3000)).toBe(true)
    expect(pushes).toHaveLength(2)
    expect(new Set(pushes).size).toBe(2)
    for (const key of pushes) expect(await outbox.status(key)).toBe('accepted')
    await submit([a, b])
    expect(await processCommand(inbox, entries)).toBe(false)
    expect(await delivery(outbox, client, now + 60000)).toBe(false)
    const token = randomUUID()
    const reply = lineReply(client)
    const enqueue = async (age: number) => {
      const eventId = randomUUID()
      await inbox.accept(
        {
          destination: userId,
          ignored: 0,
          jobs: [{ eventId, token, message: { type: 'text', text: 'fixture' } }],
        },
        Date.now() - age,
      )
    }
    await enqueue(0)
    expect(await processReply(inbox, reply)).toBe(true)
    await enqueue(0)
    expect(await processReply(inbox, reply)).toBe(true)
    await enqueue(60000)
    await processReply(inbox, reply)
    expect(replies).toEqual([token])
    const records = await db.collection('lineJobs').get()
    expect(
      records.docs
        .map((row) => row.get('state'))
        .sort((left, right) => String(left).localeCompare(String(right))),
    ).toEqual(['done', 'done', 'expired', 'rejected', 'sent'])
  } finally {
    for (const key of ['LINE_MOCK_PLATFORM_URL', 'LINE_CHANNEL_ACCESS_TOKEN']) {
      if (prior[key] === undefined) delete process.env[key]
      else process.env[key] = prior[key]
    }
    await platform.close()
  }
})
