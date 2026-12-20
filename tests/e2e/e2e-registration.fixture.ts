import { createHmac, randomBytes, randomUUID } from 'node:crypto'
import { expect } from '@playwright/test'
import type { APIRequestContext } from '@playwright/test'
import {
  mockChannelSecret,
  mockSubject,
  scopedMockIdentities,
} from '../../mocks/config/config-mock-values.mock.ts'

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
  const displayName = actor.name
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
  const envelope = (event: object) => JSON.stringify({ destination: mockSubject, events: [event] })
  const begin = message('註冊', 0)
  function card(kind: 'confirm' | 'cancel', draftId: string, index: number) {
    return {
      type: 'postback',
      mode: 'active',
      webhookEventId: randomUUID(),
      timestamp: start + index,
      source: { type: 'user', userId: actor.subject },
      replyToken: randomBytes(16).toString('hex'),
      deliveryContext: { isRedelivery: false },
      postback: { data: 'account.register.' + kind + ':' + draftId },
    }
  }
  // An unconfirmed draft, arbitrary text, and an obsolete card must not grant a login.
  for (const event of [begin, card('confirm', randomUUID(), 1), message('不應成為名稱或 ID', 2)]) {
    expect((await post(request, envelope(event))).status(), event.webhookEventId).toBe(200)
    const login = await request.post('/api/firebase-token', {
      headers: { origin: 'http://127.0.0.1:15873' },
      data: { idToken: actor.token },
    })
    expect(login.status()).toBe(403)
    expect(await login.json()).toMatchObject({ canRegister: true })
  }
  const finish = card('confirm', begin.webhookEventId, 3)
  expect((await post(request, envelope(finish))).status(), finish.webhookEventId).toBe(200)
  return { scope, actor, displayName, finish, envelope }
}
