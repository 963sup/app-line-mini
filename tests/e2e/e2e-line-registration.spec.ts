import { expect, test } from '@playwright/test'
import { mockScopeKey, mockSubject } from '../../mocks/config/config-mock-values.mock.ts'
import { post, register } from './e2e-registration.fixture'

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
  const { scope, actor, displayName, finish, envelope } = await register(request)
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
      await page.goto('/profile')
      await page.getByText(/^(Username settings|公開 ID 設定)$/).click()
      const username = page.getByRole('textbox', { name: /^(Username|公開 ID)$/ })
      await expect(username).toHaveValue(/^member-[0-9a-f]{12}$/)
      const publicId = await username.inputValue()
      if (screenshot) await page.screenshot({ path: info.outputPath('registered-account.png') })
      await page.goto('/' + publicId)
      await expect(
        page.getByRole('heading', { name: publicId, exact: true, level: 1 }),
      ).toBeVisible()
      return { uid: session.uid, publicId }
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
  expect(await identity(true)).toEqual(uid)
})
