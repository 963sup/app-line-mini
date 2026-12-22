import { lineEntries } from '../../src/bootstrap/operations/line-messaging/line-messaging-line-entries.server.ts'
import type { Batch } from '../../src/infrastructure/integrations/line/messaging/events/line-events.protocol.ts'
import { registrationPrompt } from '../../src/infrastructure/integrations/line/messaging/messages/line-registration.protocol.ts'
import { createHmac } from 'node:crypto'
import { expect, it, vi } from 'vitest'
import { receive } from '../../src/bootstrap/operations/line-messaging/line-messaging-receive.server.ts'
import { registrationGuide } from '../../src/contexts/governance/adapters/inbound/line/line-registration.server.ts'

const guest = 'U' + 'a'.repeat(32)
const member = 'U' + 'b'.repeat(32)
const groupId = 'C' + 'c'.repeat(32)

it('only prompts private guests and leaves group authorization to the group handler', async () => {
  const cases = [
    ['hello', guest, false],
    ['指令', guest, false],
    ['@bot', guest, true],
    ['@bot 註冊', guest, true],
    ['@bot 開始記錄', guest, true],
    ['@bot 查詢群組 ID', guest, true],
    ['@bot 指令', guest, false],
    ['@bot 指令', member, true],
    ['註冊', guest, false],
    ['取消', guest, false],
    ['指令', member, false],
    ['@bot 註冊', member, true],
    ['@bot 簽到', guest, true],
  ] as const
  const events = cases.map(([text, userId, self], i) => ({
    type: 'message',
    mode: 'active',
    timestamp: 100 + i,
    webhookEventId: String(i),
    replyToken: 'r' + i,
    source: text.startsWith('@') ? { type: 'group', groupId, userId } : { type: 'user', userId },
    message: {
      type: 'text',
      id: String(i),
      text,
      ...(self && {
        mention: { mentionees: [{ type: 'user', isSelf: true, index: 0, length: 4 }] },
      }),
    },
  }))
  const body = JSON.stringify({ destination: 'bot', events })
  const request = new Request('https://example.test', {
    method: 'POST',
    body,
    headers: { 'x-line-signature': createHmac('sha256', 'test').update(body).digest('base64') },
  })
  const prompt = vi.fn(async (_token: string) => {})
  const verify = vi.fn(async () => {})
  const accepted = vi.fn()
  const signed: Array<unknown> = []
  const collected: Array<unknown> = []
  const result = await receive(
    request,
    'test',
    lineEntries().entries,
    accepted,
    (batch) => {
      signed.push(...batch.events.map((e) => e.replyToken))
      return Promise.resolve()
    },
    (batch) => {
      collected.push(...batch.events.map((e) => e.replyToken))
      return Promise.resolve()
    },
    registrationGuide({
      verify,
      registered: (id) => Promise.resolve(id === member),
      trial: () => false,
      prompt,
    }),
  )
  expect(result.status).toBe(200)
  expect(verify).toHaveBeenCalledExactlyOnceWith('bot')
  expect(prompt.mock.calls).toEqual([['r0'], ['r1']])
  expect(signed).toEqual(['r4', 'r2', 'r3', 'r5', 'r7', 'r8', 'r9', 'r10', 'r11', 'r12'])
  expect(collected).toEqual(
    events
      .slice(2)
      .map((e) => e.replyToken)
      .filter((token) => token !== 'r4'),
  )
  expect(accepted.mock.calls[0]?.[0].jobs).toHaveLength(1)
})

it('offers a private start button', () => {
  expect(registrationPrompt().quickReply?.items?.[0]).toMatchObject({
    action: { type: 'message', text: '註冊' },
  })
})

it('guides private stickers and fails closed on a different bot destination', async () => {
  const prompt = vi.fn()
  const guide = registrationGuide({
    verify: (destination) =>
      destination === 'bot' ? Promise.resolve() : Promise.reject(new Error('wrong bot')),
    registered: () => Promise.resolve(false),
    trial: () => false,
    prompt,
  })
  const event = {
    type: 'message',
    mode: 'active',
    source: { type: 'user', userId: guest },
    message: { type: 'sticker' },
    timestamp: 1,
    replyToken: 'r',
    webhookEventId: 'one',
  }
  expect(await guide('bot', event)).toBe(true)
  await expect(guide('other', event)).rejects.toThrow('wrong bot')
  expect(prompt).toHaveBeenCalledExactlyOnceWith('r')
})

it('authorizes every private menu tap again, including stale cards and typed shortcuts', async () => {
  let linked = true
  const prompts = vi.fn(async (_token: string) => {})
  const guide = registrationGuide({
    verify: async () => {},
    registered: (id) => Promise.resolve(linked && id === member),
    trial: () => false,
    prompt: prompts,
  })
  const entries = lineEntries().entries
  const send = async (text: string, userId = member, timestamp: number | null = 42) => {
    const event = {
      type: 'message',
      mode: 'active',
      source: { type: 'user', userId },
      timestamp,
      webhookEventId: 'event',
      replyToken: 'token',
      message: { type: 'text', text },
    }
    const body = JSON.stringify({ destination: 'bot', events: [event] })
    const request = new Request('https://example.test', {
      method: 'POST',
      body,
      headers: { 'x-line-signature': createHmac('sha256', 'test').update(body).digest('base64') },
    })
    const jobs: Batch['jobs'] = []
    const result = await receive(
      request,
      'test',
      entries,
      (batch) => {
        jobs.push(...batch.jobs)
      },
      undefined,
      undefined,
      guide,
    )
    expect(result.status).toBe(200)
    return jobs.map((job) => job.message)
  }
  const [root] = await send('指令')
  const button = (card: typeof root, name: string) => {
    if (card?.type === 'flex' && card.contents.type === 'bubble') {
      for (const item of card.contents.body?.contents ?? []) {
        if (
          item.type === 'button' &&
          item.action.type === 'message' &&
          item.action.label === name &&
          item.action.text
        )
          return item.action.text
      }
    }
    throw new Error('Missing message button ' + name)
  }
  const [create] = await send(button(root, '建立'))
  // Creation is consumed by the signed conversation flow, never by an inline URL shortcut.
  expect(await send(button(create, '建立團隊'))).toEqual([])
  const trigger = button(create, '建立企業')
  expect(await send(trigger)).toEqual(await send('建立企業'))
  expect(await send(trigger)).toEqual([
    { type: 'text', text: expect.stringContaining('/home?line=new-enterprise') },
  ])
  expect(await send('綁定群組')).toEqual([
    { type: 'text', text: expect.stringContaining('原生標註') },
  ])
  expect(await send('註冊')).toEqual([])
  expect(await send('建立', 'bad')).toEqual([])
  expect(await send('建立', member, null)).toEqual([])
  linked = false
  for (const text of ['我的', '建立', '查詢', '出勤', '綁定', '設定', '指令', trigger]) {
    expect(await send(text)).toEqual([])
  }
  expect(prompts).toHaveBeenCalledTimes(8)
})

it('verifies the exact LINE group webhook bytes before parsing the event', async () => {
  const { groupBindingWebhook, groupMessageWebhook } =
    await import('../../mocks/fixtures/fixtures-line-webhook.mock.ts')
  const { mockChannelSecret } = await import('../../mocks/config/config-mock-values.mock.ts')
  const { signedBody } =
    await import('../../src/infrastructure/integrations/line/messaging/webhook/line-signed-body.server.ts')
  for (const fixture of [
    groupBindingWebhook(groupId),
    groupMessageWebhook(groupId, '查詢群組 ID', member),
  ]) {
    const verify = (body: string) =>
      signedBody(
        new Request('https://example.test', {
          method: 'POST',
          body,
          headers: { 'x-line-signature': fixture.signature },
        }),
        mockChannelSecret,
      )
    expect(await verify(fixture.body)).toMatchObject({
      value: { events: [{ webhookEventId: fixture.eventId, source: { groupId } }] },
    })
    expect(await verify(fixture.body + ' ')).toEqual({ error: 403 })
  }
})
