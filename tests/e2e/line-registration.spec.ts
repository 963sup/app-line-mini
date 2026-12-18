import { createHmac, randomBytes, randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import type { APIRequestContext } from '@playwright/test'
import {
  mockChannelSecret,
  mockScopeKey,
  mockSubject,
  scopedMockIdentities,
} from '../../mocks/config/mock-values.ts'

function post(request: APIRequestContext, data: string, signed = data) {
  const signature = createHmac('sha256', mockChannelSecret).update(signed).digest('base64')
  return request.post('/api/line/webhook', {
    // Preserve the signed bytes even when the body is deliberately invalid JSON.
    data: Buffer.from(data),
    headers: { 'content-type': 'application/json', 'x-line-signature': signature },
  })
}

test('LINE verifies the original bytes before parsing a webhook', async ({ request }) => {
  const verification = JSON.stringify({ destination: mockSubject, events: [] })
  expect((await post(request, verification)).status()).toBe(200)
  expect((await post(request, '{')).status()).toBe(400)
  expect((await post(request, '{', verification)).status()).toBe(403)
  expect((await post(request, verification + ' ', verification)).status()).toBe(403)
})

test('private LINE registration survives redelivery with the same MINI App identity', async ({
  request,
  browser,
}, info) => {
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
  async function identity(screenshot = false) {
    const page = await browser.newPage()
    try {
      await page.addInitScript(({ key, value }) => sessionStorage.setItem(key, value), {
        key: mockScopeKey,
        value: scope,
      })
      await page.goto('/home')
      await page
        .getByRole('combobox', { name: '本機模擬的 LINE 使用者' })
        .selectOption({ label: actor.name })
      await page.getByRole('button', { name: '使用 LINE 登入' }).click()
      const menu = page.getByRole('button', { name: /^(Account menu|帳戶選單)$/ })

      await menu.click()
      await expect(page.getByRole('menuitem', { name: displayName, exact: true })).toBeVisible()
      const session = await page.evaluate(async () => {
        const response = await fetch('/api/firebase-session', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ resume: true }),
        })
        return { status: response.status, uid: response.headers.get('x-session-uid') }
      })
      expect(session.status).toBe(204)
      expect(session.uid).toBeTruthy()
      if (screenshot) await page.screenshot({ path: info.outputPath('registered-account.png') })
      return session.uid
    } finally {
      await page.close()
    }
  }
  const uid = await identity()
  const replay = await post(
    request,
    envelope({ ...finish, deliveryContext: { isRedelivery: true } }),
  )
  expect(replay.status()).toBe(200)
  expect(await identity(true)).toBe(uid)
})
