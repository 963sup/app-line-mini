import { expect } from '@playwright/test'
import { openScopedPage, scopedTest as test } from '../support/browser-firebase.ts'

test(
  'authenticated home requests only activated capabilities; mobile sidebar and editor load on demand',
  { tag: '@isolated' },
  async ({ page, actorScope, baseURL }) => {
    test.setTimeout(90_000)
    const requests = new Set<string>()
    const origin = new URL(baseURL!).origin
    page.on('request', (request) => {
      const url = new URL(request.url())
      if (url.origin === origin && request.resourceType() === 'script') requests.add(url.pathname)
    })
    await page.addInitScript(() => performance.setResourceTimingBufferSize(3000))
    await page.setViewportSize({ width: 390, height: 844 })
    await openScopedPage(page, baseURL!, actorScope[0]!)
    await expect(page.getByRole('heading', { name: '首頁', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: '時間軸', exact: true })).toBeVisible()
    await expect
      .poll(() => [...requests].some((path) => path.endsWith('/account-access-signal.ts')))
      .toBe(true)
    const source = (filename: string) => [...requests].some((path) => path.endsWith('/' + filename))
    for (const file of [
      'sidebar-repositories.tsx',
      'repository-directory.tsx',
      'template-source.tsx',
      'repository-creation-dialog.tsx',
      'create-owner-account.tsx',
      'conversation-calendar.tsx',
      'conversation-tools.tsx',
      'task-list.tsx',
      'repository-appointments.tsx',
      'digest-settings.tsx',
      'insight-chart.tsx',
      'quick-search.tsx',
      '-quick-search.tsx',
      'status-dialog.tsx',
    ])
      expect(source(file), file + ' must not be requested before demand').toBe(false)
    const homeRequests = requests.size
    await page.getByRole('button', { name: '切換側欄' }).click()
    const sidebar = page.getByRole('dialog', { name: '側欄' })
    await expect(sidebar.getByRole('button', { name: '建立程式庫', exact: true })).toBeVisible()
    expect(source('sidebar-repositories.tsx')).toBe(true)
    expect(source('repository-directory.tsx')).toBe(true)
    expect(source('repository-creation-dialog.tsx')).toBe(false)
    expect(source('template-source.tsx')).toBe(false)
    const sidebarRequests = requests.size
    await sidebar.getByRole('button', { name: '建立程式庫', exact: true }).click()
    const editor = page.getByRole('dialog', { name: '建立程式庫', exact: true })
    await expect(editor.getByLabel('程式庫名稱')).toBeFocused()
    expect(source('repository-creation-dialog.tsx')).toBe(true)
    await page.keyboard.press('Escape')
    await expect(editor).toBeHidden()
    await expect(sidebar.getByRole('button', { name: '建立程式庫', exact: true })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(sidebar).toBeHidden()
    const samples = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .filter(
          (entry) =>
            (entry as PerformanceResourceTiming).initiatorType === 'script' &&
            new URL(entry.name).origin === location.origin,
        )
        .reduce((sum, entry) => sum + (entry as PerformanceResourceTiming).encodedBodySize, 0),
    )
    console.log('Emulator/dev actual script requests', {
      homeRequests,
      sidebarRequests,
      afterEditorRequests: requests.size,
      encodedBytes: samples,
    })
    await page.goto('/tools/templates')
    await expect(page.getByRole('heading', { name: '工序模板', exact: true })).toBeVisible()
    expect(source('template-source.tsx')).toBe(true)
    await expect(page.getByRole('button', { name: '新增模板' })).toBeVisible()
  },
)

test('root entry activates the shell only at the destination (cold and warm session)', async ({
  page,
  actorScope,
  baseURL,
}) => {
  const origin = new URL(baseURL!).origin
  const observed: { path: string; at: string }[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (
      url.origin === origin &&
      (url.pathname.endsWith('/mini-app-shell.tsx') ||
        url.pathname === '/api/account/list-my-accounts' ||
        url.pathname === '/api/firebase-token' ||
        (url.pathname === '/api/firebase-session' && request.method() === 'POST'))
    )
      observed.push({ path: url.pathname, at: new URL(page.url()).pathname })
  })
  for (const mode of ['cold', 'warm'] as const) {
    observed.length = 0
    const start = Date.now()
    if (mode === 'cold') await openScopedPage(page, baseURL!, actorScope[0]!)
    else await page.goto('/')
    await expect(page).toHaveURL((url) => url.pathname === '/home')
    await expect(page.getByRole('heading', { name: '時間軸', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: /^切換帳戶，/ })).toBeVisible()
    console.log('Entry sample', mode, JSON.stringify({ ms: Date.now() - start, observed }))
    expect(observed.filter(({ path }) => path.endsWith('/mini-app-shell.tsx'))).toEqual([
      { path: '/src/app/layouts/mini-app/mini-app-shell.tsx', at: '/home' },
    ])
    expect(observed.filter(({ path }) => path === '/api/firebase-token')).toHaveLength(
      mode === 'cold' ? 1 : 0,
    )
    expect(observed.filter(({ path }) => path === '/api/firebase-session')).toHaveLength(1)
    const directory = observed.filter(({ path }) => path === '/api/account/list-my-accounts')
    expect(directory.length).toBeGreaterThan(0)
    expect(directory.every(({ at }) => at === '/home')).toBe(true)
  }
})

for (const withReferral of [false, true]) {
  test(
    'entry registration keeps the shell inactive until confirmation: ' +
      (withReferral ? 'referral' : 'official account'),
    { tag: '@isolated' },
    async ({ page, actorScope }) => {
      const ref = withReferral ? actorScope[1]!.accountId : undefined
      const requested = new Set<string>()
      page.on('request', (request) => requested.add(new URL(request.url()).pathname))
      // Presentation-only rejection; the subsequent retry still uses the actual local identity exchange.
      await page.route(
        '**/api/firebase-token',
        (route) => route.fulfill({ status: 403, json: { canRegister: true } }),
        { times: 1 },
      )
      await page.goto(ref ? '/?ref=' + encodeURIComponent(ref) : '/')
      await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
      await expect(
        page.getByText(
          withReferral
            ? '確認推薦後建立帳號，即可繼續使用。'
            : '請在 LINE 官方帳號的私聊輸入「註冊」並確認，再回到此處重試。',
          { exact: true },
        ),
      ).toBeVisible()
      expect([...requested].some((path) => path.endsWith('/mini-app-shell.tsx'))).toBe(false)
      expect(requested.has('/api/account/list-my-accounts')).toBe(false)
      const [exchange] = await Promise.all([
        page.waitForRequest((request) => new URL(request.url()).pathname === '/api/firebase-token'),
        page
          .getByRole('button', { name: withReferral ? '接受推薦並建立帳號' : '重試', exact: true })
          .click(),
      ])
      expect(exchange.postDataJSON().registerWithReferral).toBe(ref)
      await expect(page).toHaveURL((url) => url.pathname === '/home')
      await expect(page.getByRole('heading', { name: '時間軸', exact: true })).toBeVisible()
    },
  )
}
