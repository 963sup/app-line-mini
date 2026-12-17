import { exchangeLineLogin } from '../../src/contexts/iam/contracts/application.ts'
import test from 'node:test'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { text } from 'node:stream/consumers'
import assert from 'node:assert/strict'
import { parseLineTokenExchangeInput } from '../../src/bootstrap/operations/line-identity/line-firebase-token.server.ts'
import { lineVerifier } from '../../src/infrastructure/integrations/line/authentication/verify-id-token.server.ts'

import { lineEntries, resolveLineEntry } from '../../src/environments/line.ts'
import { miniAppUrl } from '../../src/infrastructure/integrations/line/index.ts'
import { openCurrentMiniApp } from '../../src/infrastructure/integrations/line/mini-app/sharing.ts'

void test('公開 LINE 入口選擇對應 LIFF ID、Channel 與連結', () => {
  assert.equal(resolveLineEntry(null), 'miniApp')
  assert.equal(resolveLineEntry('unknown'), 'miniApp')
  assert.equal(miniAppUrl(), 'https://miniapp.line.me/' + lineEntries.miniApp.liffId)
  for (const entry of ['full', 'tall', 'compact'] as const) {
    assert.equal(resolveLineEntry(entry), entry)
    assert.equal(lineEntries[entry].channelId, lineEntries.full.channelId)
    assert.equal(miniAppUrl(entry), 'https://liff.line.me/' + lineEntries[entry].liffId)
  }
  assert.equal(new Set(Object.values(lineEntries).map(({ liffId }) => liffId)).size, 4)
  assert.notEqual(lineEntries.miniApp.channelId, lineEntries.full.channelId)
})

void test('重新開啟官方入口保留目的地及邀請片段，不轉送舊 LINE 憑證', () => {
  const invite = 'a'.repeat(64)
  const target = new URL(
    openCurrentMiniApp({
      pathname: '/notifications',
      search:
        '?lineEntry=tall&panel=invitations&ref=referrer&code=old&state=old&liff.state=old&liff.referrer=old&access_token=old&id_token=old&refresh_token=old',
      hash: '#invite=' + invite,
    }),
  )
  assert.equal(target.origin + target.pathname, miniAppUrl('tall') + '/notifications')
  assert.deepEqual(Object.fromEntries(target.searchParams), {
    lineEntry: 'tall',
    panel: 'invitations',
    ref: 'referrer',
  })
  assert.equal(target.hash, '#invite=' + invite)
  assert.equal(
    openCurrentMiniApp({ pathname: '/home', search: '', hash: '#inbox' }),
    miniAppUrl() + '/home#inbox',
  )
  assert.equal(
    openCurrentMiniApp({ pathname: '/home', search: '', hash: '#access_token=old&id_token=old' }),
    miniAppUrl() + '/home',
  )
})

void test('token parser 只傳回憑證', () => {
  assert.throws(() => parseLineTokenExchangeInput(null))
  assert.throws(() => parseLineTokenExchangeInput({ idToken: ' ' }))
  assert.throws(() => parseLineTokenExchangeInput({ idToken: 'x'.repeat(8193) }))
  assert.deepEqual(parseLineTokenExchangeInput({ idToken: 'x', owner: 'other' }), { idToken: 'x' })
})

void test('以對應 channel 驗證 token，拒絕錯誤 issuer、audience、期限與 subject', async (t) => {
  const claims = {
    sub: 'alice',
    name: '甲',
    exp: Date.now() / 1000 + 60,
    aud: '123',
    iss: 'https://access.line.me',
  }
  let status = 200
  let override: Partial<typeof claims> = {}
  const server = createServer(async (request, response) => {
    assert.equal(request.method, 'POST')
    assert.equal(request.url, '/oauth2/v2.1/verify')
    assert.equal(await text(request), 'id_token=opaque&client_id=123')
    response.writeHead(status, { 'content-type': 'application/json' })
    response.end(JSON.stringify({ ...claims, ...override }))
  })
  server.listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const previous = process.env.LINE_MOCK_PLATFORM_URL
  process.env.LINE_MOCK_PLATFORM_URL = 'http://127.0.0.1:' + address.port
  t.after(() => {
    if (previous === undefined) delete process.env.LINE_MOCK_PLATFORM_URL
    else process.env.LINE_MOCK_PLATFORM_URL = previous
  })

  const verify = lineVerifier('123')
  for (const value of [{}, { sub: '' }, { aud: '456' }, { iss: 'other' }, { exp: 0 }]) {
    override = value
    assert.deepEqual(
      await verify('opaque'),
      Object.keys(value).length ? null : { subject: 'alice', displayName: '甲' },
    )
  }
  status = 400
  assert.equal(await verify('opaque'), null)
  status = 503
  await assert.rejects(verify('opaque'))
})

void test('LINE entry preserves a public username deep link without carrying old credentials', () => {
  const url = new URL(
    openCurrentMiniApp({
      pathname: '/ming-wang',
      search: '?tab=followers&code=old&state=old',
      hash: '#access_token=old',
    }),
  )
  assert.equal(url.href, miniAppUrl() + '/ming-wang?tab=followers')
})

void test('LINE 登入只有未綁定且帶推薦意圖者可以建立帳戶，仍須重讀啟用資格', async () => {
  const operations: Array<string> = []
  const run = (state: 'registered' | 'unregistered' | 'conflict', referral?: string) =>
    exchangeLineLogin('token', referral, {
      verify: () => Promise.resolve({ subject: 'u' }),
      binding: () => Promise.resolve({ state }),
      enroll: (_id, ref) => {
        operations.push('register:' + ref)
        return Promise.resolve()
      },
      token: () => {
        operations.push('verify-active')
        return Promise.resolve(undefined)
      },
    })
  assert.deepEqual(await run('unregistered'), { status: 'forbidden', canRegister: true })
  assert.deepEqual(operations, [])
  assert.deepEqual(await run('conflict', 'ref'), { status: 'forbidden', canRegister: false })
  assert.deepEqual(operations, ['verify-active'])
  await run('registered', 'ref')
  await run('unregistered', 'ref')
  assert.deepEqual(operations, ['verify-active', 'verify-active', 'register:ref', 'verify-active'])
})

void test('私人選單只接受有效本人事件，說明不消耗註冊草稿，重播由同步器對帳', async () => {
  const { receiveRegistration } = await import('../../src/adapters/in/line/registration.server.ts')
  const userId = 'U' + 'a'.repeat(32)
  const follow = {
    type: 'follow',
    mode: 'active',
    timestamp: 100,
    webhookEventId: 'a',
    source: { type: 'user', userId },
  }
  const message = {
    ...follow,
    type: 'message',
    replyToken: 'r',
    webhookEventId: 'b',
    message: { type: 'text', text: '選單說明' },
  }
  const log: Array<string> = []
  const ports = {
    preference: () => Promise.resolve(true),
    register: () => Promise.resolve('created' as const),
    syncMenu: (id: string) =>
      Promise.resolve().then(() => {
        assert.equal(id, userId)
        log.push('sync')
      }),
  }
  await receiveRegistration(
    {
      destination: 'bot',
      events: [
        { ...follow, source: { type: 'group', userId } },
        { ...follow, mode: 'standby' },
        follow,
        follow,
        message,
        { ...message, webhookEventId: 'c', message: { type: 'text', text: '註冊' } },
      ],
    },
    new Set(),
    (_token, bodyText) =>
      Promise.resolve().then(() => {
        log.push(bodyText.includes('邀請') ? 'help' : 'created')
      }),
    () =>
      Promise.resolve().then(() => {
        log.push('verified')
      }),
    ports,
  )
  assert.deepEqual(log, ['verified', 'sync', 'help', 'created', 'sync'])
  await assert.rejects(
    receiveRegistration(
      { destination: 'bot', events: [follow] },
      new Set(),
      () => Promise.resolve(),
      () => Promise.reject(Error('wrong bot')),
      ports,
    ),
    /wrong bot/,
  )
  assert.equal(log.length, 5)
  await assert.rejects(
    receiveRegistration(
      { destination: 'bot', events: [{ ...message, message: { type: 'text', text: '註冊' } }] },
      new Set(),
      () => Promise.reject(Error('expired reply token')),
      () => Promise.resolve(),
      ports,
    ),
    /expired reply token/,
  )
  assert.deepEqual(log.slice(5), ['sync'])
})

void test('選單分流保留 IAM 衝突、停用及身分讀取失敗', async () => {
  const { lineMenuAudience } = await import('../../src/contexts/iam/contracts/application.ts')
  for (const state of ['unregistered', 'conflict'] as const) {
    assert.equal(
      await lineMenuAudience(
        'u',
        'c',
        () => Promise.resolve({ state }),
        () => assert.fail('no principal lookup'),
      ),
      state,
    )
  }
  const binding = () => Promise.resolve({ state: 'registered' as const, uid: 'owner' })
  for (const uid of [undefined, 'other', 'owner']) {
    assert.equal(
      await lineMenuAudience('u', 'c', binding, () => Promise.resolve(uid)),
      uid === 'owner' ? 'registered' : 'conflict',
    )
  }
  await assert.rejects(
    lineMenuAudience('u', 'c', binding, () => Promise.reject(Error('offline'))),
    /offline/,
  )
})
