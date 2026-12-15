import { loginThroughWorkspace, loginWithLine, scopedTest } from '../support/browser-firebase.ts'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { appOrigin } from '../../mocks/line/simulator/ports.ts'

async function signInAndWaitForDirectory(page: Page, name: string) {
  const [session, directory] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url() === appOrigin + '/api/firebase-session' &&
        response.request().method() === 'POST',
    ),
    page.waitForResponse(
      (response) =>
        response.url() === appOrigin + '/api/account/list-my-accounts' &&
        response.request().method() === 'POST',
    ),
    page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click(),
  ])
  expect(session.status()).toBe(204)
  expect(directory.status()).toBe(200)
  expect(await directory.json()).toMatchObject({
    accounts: expect.arrayContaining([expect.objectContaining({ kind: 'User', name })]),
  })
}

scopedTest('本機首頁使用官方 LIFF Mock，無須連接 LINE', { tag: '@isolated' }, async ({ page }) => {
  // This journey signs in twice and visits lazy routes on a cold development server.
  test.setTimeout(90_000)
  const remote: Array<string> = []
  await page.route(
    (url) =>
      ['http:', 'https:'].includes(url.protocol) &&
      url.origin !== appOrigin &&
      ![process.env.FIREBASE_AUTH_EMULATOR_HOST, process.env.FIRESTORE_EMULATOR_HOST]
        .map((host) => 'http://' + host)
        .includes(url.origin),
    (route) => {
      remote.push(route.request().url())
      return route.abort()
    },
  )
  await page.goto('/')
  const signIn = page.getByRole('button', { name: '使用 LINE 登入', exact: true })
  await signIn.click({ trial: true })
  const scriptBytes = () =>
    page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .map((entry) => entry as PerformanceResourceTiming)
        .filter(
          (entry) =>
            entry.initiatorType === 'script' && new URL(entry.name).origin === location.origin,
        )
        .reduce((total, entry) => total + entry.encodedBodySize, 0),
    )
  const homeBytes = await scriptBytes()
  expect(
    (
      await page.request.post('/api/account/read-account', {
        data: {},
        headers: { origin: appOrigin },
      })
    ).status(),
  ).toBe(401)
  await signInAndWaitForDirectory(page, 'Local developer')
  await expect(page).toHaveURL((url) => url.pathname === '/home')
  await expect(page.getByRole('button', { name: '切換帳戶，Local developer' })).toBeVisible()
  const toggle = page.getByRole('button', { name: '切換帳戶，Local developer' })
  const workspaceBytes = await scriptBytes()
  await toggle.click()
  await expect(page.getByRole('button', { name: /Local developer.*個人帳戶/ })).toBeVisible()
  const menuBytes = await scriptBytes()
  console.log('LINE mock dev JS bytes', {
    home: homeBytes,
    login: workspaceBytes - homeBytes,
    menu: menuBytes - workspaceBytes,
  })
  expect(new URL(page.url()).pathname).toBe('/home')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '帳戶選單' }).click()
  await expect(page.getByRole('menuitem', { name: 'Local developer', exact: true })).toBeVisible()
  await page.getByRole('menuitem', { name: '個人檔案' }).click()
  await expect(page.getByRole('button', { name: '登出', exact: true })).toHaveCount(0)
  await page.getByRole('link', { name: '設定', exact: true }).click()
  await page.getByRole('button', { name: '登出', exact: true }).click()
  await expect(page.getByRole('button', { name: '重新登入', exact: true })).toBeVisible()
  expect(
    (
      await page.request.post('/api/account/read-account', {
        headers: { origin: appOrigin },
        data: {},
      })
    ).status(),
  ).toBe(401)
  const nextLaunch = await page.context().newPage()
  await nextLaunch.goto(appOrigin)
  await nextLaunch.getByLabel('本機模擬的 LINE 使用者').selectOption({ label: 'Local owner' })
  await signInAndWaitForDirectory(nextLaunch, 'Local owner')
  await expect(nextLaunch.getByRole('button', { name: '切換帳戶，Local owner' })).toBeVisible()
  // 'login' is a valid, unclaimed username in the emulator. Invalid names take the router's 404.
  await page.goto('/login')
  await expect(page.getByRole('alert')).toHaveText('找不到頁面')
  await expect(page.getByRole('heading', { name: '找不到頁面' })).toBeVisible()
  await page.getByRole('link', { name: '返回首頁', exact: true }).click()
  await expect(page).toHaveURL(appOrigin + '/home')
  await page.goto('/-login')
  await expect(page.getByRole('heading', { name: '找不到頁面' })).toBeVisible()
  expect(remote).toEqual([])
})

for (const width of [390, 1280]) {
  scopedTest(
    '帳戶切換、重新整理與成員撤權 ' + width,
    { tag: '@isolated' },
    async ({ page, request, actorScope }) => {
      const accountId = 'organization:' + crypto.randomUUID()
      const name = '組織 ' + width
      const headers = { origin: appOrigin }
      const post = (client: typeof request, path: string, data: object) =>
        client.post(appOrigin + '/api/' + path, { headers, data: { accountId, ...data } })
      const member = page.context().request
      const userId = await loginWithLine(member, appOrigin, actorScope[0].token)
      await loginWithLine(request, appOrigin, actorScope[1].token)
      expect(
        (await post(request, 'account/manage-owners', { action: 'create', name })).status(),
      ).toBe(200)
      const membership = (action: string, expectedVersion: number) =>
        post(request, 'iam/change-owner-eligibility', { action, expectedVersion, userId })
      expect((await membership('add-member', 1)).status()).toBe(200)
      expect((await post(request, 'account/list-my-accounts', {})).status()).toBe(200)
      expect((await post(member, 'account/manage-owners', { action: 'inspect' })).status()).toBe(
        403,
      )
      await page.setViewportSize({ width, height: 800 })
      const showSidebar = async () => {
        if (width < 768) await page.getByRole('button', { name: '切換側欄' }).click()
      }
      let sessionReads = 0
      let directoryReads = 0
      page.on('request', (inputRequest) => {
        const path = new URL(inputRequest.url()).pathname
        if (path === '/api/firebase-session' && inputRequest.method() === 'POST') sessionReads++
        if (path === '/api/account/list-my-accounts') directoryReads++
      })
      await loginThroughWorkspace(page, appOrigin)
      await showSidebar()
      const switcher = page.getByRole('button', { name: /切換帳戶，/ })
      await expect(switcher).toBeVisible()
      expect(sessionReads).toBe(1)
      // The HTTP read and first authoritative access signal can race; at most one catch-up read.
      expect(directoryReads).toBeGreaterThanOrEqual(1)
      expect(directoryReads).toBeLessThanOrEqual(2)
      await switcher.click()
      const pending = page.waitForRequest(
        (req) => new URL(req.url()).pathname === '/api/account/list-my-accounts',
      )
      let resume!: () => void
      const release = new Promise<void>((resolve) => {
        resume = resolve
      })
      await page.route(
        '**/api/account/list-my-accounts',
        async (route) => {
          await release
          await route.continue()
        },
        { times: 1 },
      )
      await page.getByRole('button', { name: name + ' 組織帳戶' }).click()
      const superseded = await pending
      try {
        await expect(page.getByRole('button', { name: '切換帳戶，Local developer' })).toBeVisible()
        await expect(page.getByText('載入帳戶中…')).toHaveCount(0)
        await switcher.click()
        await page.getByRole('button', { name: 'Local developer 個人帳戶' }).click()
        await expect.poll(() => new URL(page.url()).searchParams.get('workspace')).toBe(userId)
      } finally {
        resume()
      }
      await expect.poll(() => superseded.failure()?.errorText).toContain('ABORTED')
      await expect(page.getByRole('button', { name: '切換帳戶，Local developer' })).toBeVisible()
      await switcher.click()
      await page.getByRole('button', { name: name + ' 組織帳戶' }).click()
      await expect(page.getByRole('button', { name: '切換帳戶，' + name })).toBeVisible()
      await page.reload()
      await showSidebar()
      await expect(page.getByRole('button', { name: '切換帳戶，' + name })).toBeVisible()
      expect((await membership('remove-member', 2)).status()).toBe(200)
      expect((await post(member, 'account/list-my-accounts', {})).status()).toBe(403)
      await page.evaluate(() => window.dispatchEvent(new Event('focus')))
      await expect(page.getByRole('button', { name: '切換帳戶，Local developer' })).toBeVisible()
      await expect.poll(() => new URL(page.url()).searchParams.get('workspace')).toBe(userId)
      await page.getByRole('button', { name: /切換帳戶，/ }).click()
      await expect(page.getByRole('button', { name: name + ' 組織帳戶' })).toHaveCount(0)
    },
  )
}
