import assert from 'node:assert/strict'
import test from 'node:test'
import { receiveTelegramWebhook } from '../../src/adapters/in/telegram/webhook.server.ts'
import { telegramPingResponder } from '../../src/adapters/out/integrations/telegram-ping.server.ts'
import { readBoundedBody } from '../../src/infrastructure/http/request/bounded-body.server.ts'
import {
  configuredTelegramSender,
  createTelegramBot,
  sendTelegramText,
} from '../../src/infrastructure/integrations/telegram/index.server.ts'

const secret = 'local-test-secret'
const message = {
  from: { id: 42, is_bot: false },
  chat: { id: 42, type: 'private' },
  text: '/ping',
}
const ping = { update_id: 1, message }

function request(body: unknown = ping, token: string | null = secret) {
  return new Request('https://example.test/api/telegram/webhook', {
    method: 'POST',
    headers: token === null ? {} : { 'X-Telegram-Bot-Api-Secret-Token': token },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

function fixture() {
  const seen = new Set<number>()
  const sent: Array<number> = []
  const claim = (id: number) =>
    Promise.try(() => {
      if (seen.has(id)) return false
      seen.add(id)
      return true
    })
  const send = (id: number, text: string) =>
    Promise.try(() => {
      assert.equal(text, 'pong')
      sent.push(id)
    })
  const deps = { secret, readBoundedBody, answerPing: telegramPingResponder(claim, send) }
  return { deps, seen, sent, claim, send }
}

void test('Telegram verifies the configured secret before reading JSON', async () => {
  const { deps, seen, sent } = fixture()
  for (const token of [null, 'bad', 'local-test-secreT']) {
    const req = request('{', token)
    assert.equal((await receiveTelegramWebhook(req, deps)).status, 403)
    assert.equal(req.bodyUsed, false)
  }
  for (const value of [undefined, '', 'invalid!', 'a'.repeat(257)]) {
    assert.equal((await receiveTelegramWebhook(request(), { ...deps, secret: value })).status, 503)
  }
  assert.equal(seen.size, 0)
  assert.deepEqual(sent, [])
})

void test('Telegram rejects malformed inputs and ignores unsupported updates without writes', async () => {
  const { deps, seen, sent } = fixture()
  for (const body of [
    '{',
    null,
    {},
    { ...ping, update_id: -1 },
    { ...ping, update_id: 1.5 },
    { ...ping, message: { ...message, from: undefined } },
    { ...ping, message: { ...message, from: { id: 42 } } },
    { ...ping, message: { ...message, from: { id: 42, is_bot: true } } },
    ...[0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1].map((id) => ({
      ...ping,
      message: { ...message, chat: { ...message.chat, id }, from: { ...message.from, id } },
    })),
    { ...ping, message: { ...message, from: { id: 2, is_bot: false } } },
  ]) {
    assert.equal((await receiveTelegramWebhook(request(body), deps)).status, 400)
  }
  for (const body of [
    { update_id: 3 },
    { ...ping, message: { ...message, text: '/other' } },
    { ...ping, message: { ...message, chat: { type: 'group', id: -1 } } },
  ]) {
    assert.equal((await receiveTelegramWebhook(request(body), deps)).status, 204)
  }
  assert.equal(seen.size, 0)
  assert.deepEqual(sent, [])
})

void test('Concurrent Telegram deliveries send once and distinct update IDs remain independent', async () => {
  const { deps, sent, seen } = fixture()
  const responses = await Promise.all(
    [1, 1, 2, 1].map((update_id) => receiveTelegramWebhook(request({ ...ping, update_id }), deps)),
  )
  assert.deepEqual(
    responses.map((r) => r.status),
    [204, 204, 204, 204],
  )
  assert.deepEqual([...seen], [1, 2])
  assert.deepEqual(sent, [42, 42])
})

void test('Storage failure permits retry, unconfirmed Telegram delivery retains the claim', async (t) => {
  const log = t.mock.method(console, 'error', () => {})
  const { deps, sent, claim, send } = fixture()
  const fail = () => {
    return Promise.reject(Object.assign(new Error('private'), { name: 'private' }))
  }
  const rejected = await receiveTelegramWebhook(request(), {
    ...deps,
    answerPing: telegramPingResponder(fail, send),
  })
  assert.equal(rejected.status, 503)
  const result = await receiveTelegramWebhook(request(), {
    ...deps,
    answerPing: telegramPingResponder(claim, fail),
  })
  assert.equal(result.status, 502)
  assert.equal(await result.text(), '')
  assert.equal(result.headers.get('cache-control'), 'no-store')
  assert.deepEqual(
    log.mock.calls.map((call) => call.arguments),
    [['Telegram update claim failed'], ['Telegram reply unconfirmed']],
  )
  assert.equal((await receiveTelegramWebhook(request(), deps)).status, 204)
  assert.deepEqual(sent, [])
})

void test('grammY receives plain text once and propagates provider rejection', async () => {
  const bot = createTelegramBot('123:fixture')
  const calls: Array<unknown> = []
  bot.api.config.use((_prev, method, payload) =>
    Promise.try(() => {
      calls.push([method, payload])
      return { ok: false, error_code: 403, description: 'blocked' }
    }),
  )
  await assert.rejects(sendTelegramText(bot, 42, 'pong'), /blocked/)
  assert.deepEqual(calls, [['sendMessage', { chat_id: 42, text: 'pong' }]])
})

void test('A valid ping over the request budget cannot reserve an update or send a reply', async () => {
  const { deps, seen, sent } = fixture()
  const body = JSON.stringify(ping).padEnd(4.5 * 1024 * 1024, ' ')
  assert.equal((await receiveTelegramWebhook(request(body + ' '), deps)).status, 400)
  assert.equal(seen.size, 0)
  assert.deepEqual(sent, [])
  assert.equal((await receiveTelegramWebhook(request(body), deps)).status, 204)
  assert.deepEqual(sent, [42])
})

void test('An unavailable Telegram sender fails closed before reading the body', async () => {
  const { deps } = fixture()
  for (const token of [undefined, ' ', '07:bot', '7:', '7:bad!', '7:bad:token']) {
    assert.equal(configuredTelegramSender(token), undefined)
  }
  const sender = configuredTelegramSender('  123:fixture-A  ')
  assert.equal(sender?.botId, '123')
  assert.equal(typeof sender.send, 'function')
  const req = request()
  const response = await receiveTelegramWebhook(req, { ...deps, answerPing: undefined })
  assert.equal(response.status, 503)
  assert.equal(req.bodyUsed, false)
})
