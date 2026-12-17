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
