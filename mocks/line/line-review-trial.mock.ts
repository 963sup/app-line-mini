import { createHmac, randomUUID } from 'node:crypto'
import { LineBotClient } from '@line/bot-sdk'
import type { messagingApi } from '@line/bot-sdk'
import { mockChannelSecret, mockIdentities } from '../config/config-mock-values.mock.ts'
import { botToken } from '../fixtures/fixtures-line-api-fixtures.mock.ts'
import { startPlatform } from './simulator/line-api-simulator.mock.ts'
import type { TrialCase } from '../../src/contexts/governance/contracts/organization-public.api.ts'
import { reviewTrial } from '../../src/contexts/governance/contracts/organization-application.api.ts'
import {
  trialEvent,
  trialPush,
  trialStatus,
} from '../../src/infrastructure/integrations/line/messaging/messages/line-review-trial.server.ts'
import { receive } from '../../src/bootstrap/operations/line-messaging/line-messaging-receive.server.ts'

const destination = 'U' + '0'.repeat(32)
const [reviewer, owner] = mockIdentities
const pair = { owner: owner.subject, reviewer: reviewer.subject }

/** Synthetic one-to-one webhook. The two demo roles are fixed to separate local accounts. */
export function reviewEvent(
  role: 'owner' | 'reviewer',
  data?: string,
  source = 'user',
  channel = { destination, ...pair },
  text = '申請開通',
) {
  const userId = channel[role]
  const event = {
    mode: 'active',
    timestamp: Date.now(),
    webhookEventId: randomUUID(),
    replyToken: randomUUID(),
    source: { type: source, userId },
    ...(data === undefined
      ? { type: 'message', message: { type: 'text', text, id: '1' } }
      : { type: 'postback', postback: { data } }),
  }
  const body = JSON.stringify({ destination: channel.destination, events: [event] })
  return new Request('http://127.0.0.1/api/line/webhook', {
    method: 'POST',
    body,
    headers: {
      'x-line-signature': createHmac('sha256', mockChannelSecret).update(body).digest('base64'),
    },
  })
}

/** One process, one synthetic enterprise. No production route, credentials or durable state. */
export async function startReviewTrial() {
  const pushes: Array<{ to: string; message: messagingApi.TextMessage }> = []
  const platform = await startPlatform(false, (to, messages) =>
    pushes.push({ to, message: messages[0] as messagingApi.TextMessage }),
  )
  const bot = LineBotClient.fromChannelAccessToken({
    channelAccessToken: botToken,
    apiBaseURL: platform.baseURL,
  })
  const seen = new Set<string>()
  let current: TrialCase | null = null
  async function webhook(request: Request) {
    return receive(
      request,
      mockChannelSecret,
      [],
      () => {},
      async (batch) => {
        if (batch.destination !== destination) return
        for (const event of batch.events) {
          const input = trialEvent(batch.destination, event)
          if (!input || seen.has(input.id)) continue
          seen.add(input.id)
          const result = reviewTrial(current ?? undefined, pair, input.sender, input.intent)
          if (!result) continue
          if (result.next) {
            current = result.next
            await bot.pushMessage(trialPush(pair, result.next), randomUUID())
          }
          if (typeof event.replyToken === 'string' && event.replyToken)
            await bot.replyMessage({
              replyToken: event.replyToken,
              messages: [{ type: 'text', text: trialStatus[result.status] }],
            })
        }
      },
    )
  }
  return { webhook, pushes, read: () => current, close: platform.close }
}
