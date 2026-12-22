import { expect, test } from '@playwright/test'

test('a session survives reload but cannot cross sign-out and a second login', async ({
  page,
}, info) => {
  const login = page.getByRole('button', { name: '使用 LINE 登入' })
  const menu = page.getByRole('button', { name: /^(Account menu|帳戶選單)$/ })
  const account = (name: string) => page.getByRole('menuitem', { name, exact: true })
  const sessionResponse = (method: string, path: string) =>
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === path && response.request().method() === method,
    )
  async function signIn(name: string) {
    await page
      .getByRole('combobox', { name: '本機模擬的 LINE 使用者' })
      .selectOption({ label: name })
    const token = sessionResponse('POST', '/api/firebase-token')
    await login.click()
    expect((await token).status()).toBe(200)
    await menu.click()
    await expect(account(name)).toBeVisible()
  }

  await page.goto('/home')
  await expect(login).toBeVisible()
  await signIn('Local developer')
  await page.reload()
  await menu.click()
  await expect(account('Local developer')).toBeVisible()
  const logout = sessionResponse('DELETE', '/api/firebase-session')
  await page.getByRole('menuitem', { name: /^(Sign out|登出)$/ }).click()
  expect((await logout).status()).toBe(204)
  const resume = page.getByRole('button', { name: /^(Sign in again|重新登入)$/ })
  await expect(resume).toBeVisible()
  const probe = sessionResponse('POST', '/api/firebase-session')
  await page.reload()
  const result = await probe
  expect(result.status()).toBe(204)
  expect(result.headers()['x-session-uid']).toBeUndefined()
  await expect(resume).toBeVisible()
  await expect(menu).toHaveCount(0)
  await resume.click()
  await signIn('Local owner')
  await expect(account('Local developer')).toHaveCount(0)
  await page.screenshot({ path: info.outputPath('second-account.png') })
})

test('an untrusted origin cannot resume a session', async ({ request }) => {
  const response = await request.post('/api/firebase-session', {
    headers: { Origin: 'https://untrusted.invalid' },
    data: { resume: true },
  })
  expect(response.status()).toBe(403)
  expect(response.headers()['set-cookie']).toBeUndefined()
})

test('Telegram shows a public frame during resume without requesting LIFF', async ({ page }) => {
  const liff: Array<string> = []
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname
    if (/liff/i.test(path)) liff.push(path)
  })
  await page.addInitScript(() => {
    Object.assign(window, {
      Telegram: { WebApp: { ready: () => performance.mark('telegram-ready') } },
    })
  })
  const pending = page.waitForRequest('**/api/firebase-session')
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/firebase-session', async (route) => {
    await gate
    await route.continue()
  })
  await page.goto('/home?lineEntry=full#tgWebAppData=fixture', { waitUntil: 'domcontentloaded' })
  try {
    await pending
    await expect(page.getByRole('status').filter({ hasText: /Loading|載入/ })).toBeVisible()
    expect(
      await page.evaluate(() => performance.getEntriesByName('telegram-ready').length),
    ).toBeGreaterThan(0)
    await expect(page.getByRole('button', { name: /^(Account menu|帳戶選單)$/ })).toHaveCount(0)
  } finally {
    release()
  }
  await expect(page.getByRole('status').filter({ hasText: 'Telegram' })).toBeVisible()
  await expect(page.getByRole('combobox', { name: '本機模擬的 LINE 使用者' })).toHaveCount(0)
  expect(liff).toEqual([])
})
