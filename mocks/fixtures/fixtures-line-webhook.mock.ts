import { createHmac, randomUUID } from 'node:crypto'
import { mockChannelSecret, mockSubject } from '../config/config-mock-values.mock.ts'

export function groupLookupWebhook(groupId: string) {
  return groupMessageWebhook(groupId, '查詢群組 ID')
}

export function groupMessageWebhook(groupId: string, text: string, userId = mockSubject) {
  const eventId = randomUUID()
  const body = JSON.stringify({
    destination: mockSubject,
    events: [
      {
        mode: 'active',
        type: 'message',
        timestamp: Date.now(),
        webhookEventId: eventId,
        replyToken: eventId,
        source: { type: 'group', groupId, userId },
        message: {
          type: 'text',
          text: '@Bot ' + text,
          mention: { mentionees: [{ type: 'user', isSelf: true, index: 0, length: 4 }] },
        },
      },
    ],
  })
  const signature = createHmac('sha256', mockChannelSecret).update(body).digest('base64')
  return { body, signature, eventId }
}
