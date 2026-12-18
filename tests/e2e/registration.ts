import { createHmac, randomBytes, randomUUID } from 'node:crypto'
import { expect } from '@playwright/test'
import type { APIRequestContext } from '@playwright/test'
import {
  mockChannelSecret,
  mockSubject,
  scopedMockIdentities,
} from '../../mocks/config/mock-values.ts'

export function post(request: APIRequestContext, data: string, signed = data) {
  const signature = createHmac('sha256', mockChannelSecret).update(signed).digest('base64')
  return request.post('/api/line/webhook', {
    // Preserve the signed bytes even when the body is deliberately invalid JSON.
    data: Buffer.from(data),
    headers: { 'content-type': 'application/json', 'x-line-signature': signature },
  })
}

export async function register(request: APIRequestContext) {
  const scope = randomBytes(14).toString('hex')
  const [actor] = scopedMockIdentities(scope)
  const displayName = '測試成員' + scope.slice(0, 6)
  const start = Date.now() - 3000
  function message(text: string, index: number) {
    return {
      type: 'message',
      mode: 'active',
      webhookEventId: randomUUID(),
      timestamp: start + index,
      source: { type: 'user', userId: actor.subject },
      replyToken: randomBytes(16).toString('hex'),
      deliveryContext: { isRedelivery: false },
      message: { type: 'text', id: String(start + index), text },
    }
  }
  const envelope = (event: ReturnType<typeof message>) =>
    JSON.stringify({ destination: mockSubject, events: [event] })
  const begin = message('註冊', 0)
  const name = message(displayName, 1)
  const finish = message('member' + scope, 2)
  for (const event of [begin, name, finish]) {
    const response = await post(request, envelope(event))
    expect(response.status(), event.webhookEventId).toBe(200)
  }
  return { scope, actor, displayName, finish, envelope }
}
