import { registrationPrompt } from '../../src/infrastructure/integrations/line/messaging/messages/line-registration.protocol.ts'
import { createHmac } from 'node:crypto'
import { expect, it, vi } from 'vitest'
import { receive } from '../../src/bootstrap/operations/line-messaging/line-messaging-receive.server.ts'
import { registrationGuide } from '../../src/contexts/governance/adapters/inbound/line/line-registration.server.ts'
import { privateCommandHelp } from '../../src/contexts/communication/adapters/inbound/line/line-command-help.adapter.ts'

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
    [privateCommandHelp()],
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
