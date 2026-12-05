import test from 'node:test'
import assert from 'node:assert/strict'
import { tokenInput } from '../../src/integrations/line/authentication/token.ts'
import { lineVerifier } from '../../src/integrations/line/authentication/verify-id-token.server.ts'

test('token parser 只傳回憑證', () => {
  assert.throws(() => tokenInput(null))
  assert.throws(() => tokenInput({ idToken: ' ' }))
  assert.throws(() => tokenInput({ idToken: 'x'.repeat(8193) }))
  assert.deepEqual(tokenInput({ idToken: 'x', owner: 'other' }), { idToken: 'x' })
})

test('以對應 channel 驗證 token，拒絕錯誤 issuer、audience、期限與 subject', async () => {
  const claims = { sub: 'alice', name: '甲', exp: Date.now() / 1000 + 60, aud: '123', iss: 'https://access.line.me' }
  for (const override of [{}, { sub: '' }, { aud: '456' }, { iss: 'other' }, { exp: 0 }]) {
    const verify = lineVerifier('123', async (url, options) => {
      assert.equal(url, 'https://api.line.me/oauth2/v2.1/verify')
      assert.equal(options?.method, 'POST')
      assert.equal(String(options.body), 'id_token=opaque&client_id=123')
      return Response.json({ ...claims, ...override })
    })
    assert.deepEqual(await verify('opaque'), Object.keys(override).length ? null : { subject: 'alice', displayName: '甲' })
  }
  assert.equal(await lineVerifier('123', async () => new Response(null, { status: 400 }))('expired'), null)
  await assert.rejects(lineVerifier('123', async () => new Response(null, { status: 503 }))('token'))
})
