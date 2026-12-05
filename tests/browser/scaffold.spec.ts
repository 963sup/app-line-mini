import { loginWithLine, loginThroughWorkspace } from '../support/browser-firebase.ts'
import { expect, test } from '@playwright/test'
import { createHmac } from 'node:crypto'
import { appOrigin, fixtureOrigin, builtOrigin } from '../../mocks/line/simulator/ports.ts'
import {
  mockChannelSecret,
  mockOwnerToken,
  mockSubject,
  mockToken,
} from '../../mocks/config/mock-values.ts'

test('本機首頁使用官方 LIFF Mock，無須連接 LINE', async ({ page, request }) => {
  const remote: string[] = []
  await page.route(
    (url) => ['http:', 'https:'].includes(url.protocol) && url.origin !== appOrigin
      && !['http://127.0.0.1:9099', 'http://127.0.0.1:8080'].includes(url.origin),
    (route) => {
      remote.push(route.request().url())
      return route.abort()
    },
  )
  await page.goto('/')
  const signIn = page.getByRole('button', { name: '使用 LINE 登入', exact: true })
  await expect(signIn).toBeVisible()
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
  await signIn.click()
  await expect(page.getByRole('button', { name: '切換帳戶，Local developer' })).toBeVisible()
  await expect(page.locator('[data-slot="sidebar-footer"]')).toContainText('Local developer')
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
  expect(new URL(page.url()).pathname).toBe('/')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Account menu' }).click()
  await page.getByRole('menuitem', { name: 'Your profile' }).click()
  await expect(page.getByRole('button', { name: '登出', exact: true })).toHaveCount(0)
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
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
  await nextLaunch.getByRole('button', { name: '使用 LINE 登入' }).click()
  await expect(nextLaunch.getByRole('button', { name: '切換帳戶，Local owner' })).toBeVisible()
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: '找不到頁面' })).toBeVisible()
  expect(remote).toEqual([])
  expect((await request.get('/fixture/record')).status()).toBe(404)
  expect((await request.post('/api/fixture/record')).status()).toBe(404)
})

test('正式 Account 路由從 Session 解析操作者並套用 IAM 本人政策', async ({ request }) => {
  const headers = { origin: appOrigin }
  const read = (data: object) =>
    request.post(appOrigin + '/api/account/read-account', { headers, data })
  expect((await read({})).status()).toBe(401)
  const id = await loginWithLine(request, appOrigin, mockToken)
  const accountId = 'organization:' + crypto.randomUUID()
  const manage = (path: string, data: object) =>
    request.post(appOrigin + '/api/' + path, { headers, data: { accountId, ...data } })
  expect(await (await manage('account/manage-owners', { action: 'create' })).json()).toEqual({
    status: 'ok',
    version: 1,
  })
  expect(
    (
      await manage('iam/change-owner-eligibility', {
        action: 'remove-member',
        expectedVersion: 1,
        userId: id,
      })
    ).status(),
  ).toBe(409)
  expect(await (await manage('account/manage-owners', { action: 'inspect' })).json()).toEqual({
    status: 'ok',
    ownership: { version: 1, members: [id], directOwners: [id] },
  })
  const response = await read({})
  expect(response.status()).toBe(200)
  expect(await response.json()).toEqual({
    status: 'ok',
    account: { id, createdAt: expect.any(String) },
  })
  const denied = await read({ accountId: 'other', subject: 'other' })
  expect(denied.status()).toBe(403)
  expect(await denied.json()).toEqual({ status: 'forbidden' })
  expect((await read({ accountId: 42 })).status()).toBe(400)
  expect(
    (await request.delete(appOrigin + '/api/firebase-session', { headers })).status(),
  ).toBe(204)
  expect((await read({ accountId: id })).status()).toBe(401)
})

test('隔離生成的 Command 共用 mock 身分、授權與冪等寫入', async ({ page, request }) => {
  const base = fixtureOrigin
  let exchanges = 0
  page.on('request', (req) => {
    if (new URL(req.url()).pathname === '/api/firebase-token') exchanges++
  })
  const post = (data: object) =>
    page.request.post(base + '/api/fixture/record', { data, headers: { origin: base } })
  expect((await post({})).status()).toBe(401)
  expect((await post({ idToken: 'invalid' })).status()).toBe(401)
  await page.goto(base + '/fixture/record')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  await expect(page.getByRole('button', { name: '確認送出' })).toBeVisible()
  expect(exchanges).toBe(1)
  expect(
    (
      await page.request.post(base + '/api/fixture/record', {
        data: {},
        headers: { origin: 'https://untrusted.test' },
      })
    ).status(),
  ).toBe(403)
  expect((await post({ restricted: true })).status()).toBe(403)
  const data = JSON.stringify({
    destination: 'local',
    events: [
      {
        type: 'postback',
        mode: 'active',
        source: { type: 'user', userId: mockSubject },
        webhookEventId: 'fixture-event',
        replyToken: 'fixture-reply',
        postback: { data: 'action=fixture' },
      },
    ],
  })
  const webhook = (signature: string) =>
    request.post(base + '/api/line/webhook', { data, headers: { 'x-line-signature': signature } })
  expect((await webhook('invalid')).status()).toBe(403)
  expect(
    (await webhook(createHmac('sha256', mockChannelSecret).update(data).digest('base64'))).status(),
  ).toBe(200)
  await expect
    .poll(async () => (await (await post({ probe: true })).json()).status)
    .toBe('existing')
  expect(await (await post({})).json()).toEqual({ status: 'existing' })
  await page.goto(base + '/fixture/record')
  await page.getByRole('button', { name: '確認送出' }).click()
  await expect(page.getByRole('status')).toHaveText('existing')
  expect(exchanges).toBe(1)
  const cleared = await page.request.delete(base + '/api/firebase-session', { headers: { origin: base } })
  expect(cleared.status()).toBe(204)
  expect((await post({})).status()).toBe(401)
})

test('正式 SPA 深層連結保留搜尋條件、RPC 與 Router Cache', async ({ page, request }) => {
  const base = builtOrigin
  const html = await (
    await request.get(base + '/lookup?term=needle&extra=discard-me', {
      headers: { accept: 'text/html' },
    })
  ).text()
  expect(html).toBe(await (await request.get(base + '/_shell.html')).text())
  expect(html).not.toContain('needle')
  const privateDocument = await request.get(base + '/fixture/record', {
    headers: { accept: 'text/html' },
  })
  expect(await privateDocument.text()).toBe(html)
  expect(html).not.toContain(mockToken)
  const event = JSON.stringify({ destination: 'fixture', events: [] })
  const webhook = (signature: string) =>
    request.post(base + '/api/line/webhook', {
      data: event,
      headers: { 'x-line-signature': signature },
    })
  expect((await webhook('invalid')).status()).toBe(403)
  expect(
    (await webhook(createHmac('sha256', 'fixture-only').update(event).digest('base64'))).status(),
  ).toBe(200)
  expect((await request.post(base + '/api/fixture/record', { data: {} })).status()).toBe(401)
  await page.goto(base + '/lookup?term=needle')
  await page.reload()
  await expect(page.getByRole('status')).toContainText('needle')
  expect(new URL(page.url()).searchParams.get('term')).toBe('needle')
  await page.goto(base)
  await page.getByRole('link', { name: '查詢' }).click()
  const status = page.getByRole('status')
  await expect(status).toContainText('first')
  const first = await status.textContent()
  await page.goBack()
  await page.getByRole('link', { name: '查詢' }).click()
  await expect(status).toHaveText(first!)
  await page.goto(base + '/lookup?term=second&extra=discard-me')
  await expect(status).toContainText('second')
  expect(JSON.parse((await status.textContent())!).fields).toEqual({ term: 'second' })
})

for (const width of [390, 1280]) {
  test('帳戶切換、重新整理與成員撤權 ' + width, async ({ page, request }) => {
    const accountId = 'organization:' + crypto.randomUUID()
    const name = '組織 ' + width
    const headers = { origin: appOrigin }
    const post = (client: typeof request, path: string, data: object) =>
      client.post(appOrigin + '/api/' + path, { headers, data: { accountId, ...data } })
    const member = page.context().request
    const userId = await loginWithLine(member, appOrigin, mockToken)
    await loginWithLine(request, appOrigin, mockOwnerToken)
    expect(
      (await post(request, 'account/manage-owners', { action: 'create', name })).status(),
    ).toBe(200)
    const membership = (action: string, expectedVersion: number) =>
      post(request, 'iam/change-owner-eligibility', { action, expectedVersion, userId })
    expect((await membership('add-member', 1)).status()).toBe(200)
    expect((await post(request, 'account/list-my-accounts', {})).status()).toBe(200)
    expect((await post(member, 'account/manage-owners', { action: 'inspect' })).status()).toBe(403)
    await page.setViewportSize({ width, height: 800 })
    const showSidebar = async () => {
      if (width < 768) await page.getByRole('button', { name: '切換側欄' }).click()
    }
    let sessionReads = 0
    let directoryReads = 0
    page.on('request', (request) => {
      const path = new URL(request.url()).pathname
      if (path === '/api/firebase-session' && request.method() === 'POST') sessionReads++
      if (path === '/api/account/list-my-accounts') directoryReads++
    })
    await loginThroughWorkspace(page, appOrigin)
    await showSidebar()
    const switcher = page.getByRole('button', { name: /切換帳戶，/ })
    await expect(switcher).toBeVisible()
    expect(sessionReads).toBe(1)
    expect(directoryReads).toBe(1)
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
  })
}

test('正式動態 Query 從深層連結及重新整理取得可信欄位', async ({ page }) => {
  await page.goto(builtOrigin + '/projects/p-42?projectId=spoof&term=a')
  await expect(page.getByRole('region', { name: '工作區' })).toBeVisible()
  await page.reload()
  const status = page.getByRole('status')
  await expect(status).toContainText('p-42')
  expect(JSON.parse((await status.textContent())!).fields).toEqual({ projectId: 'p-42', term: 'a' })
})

test('契約選取的 LIFF、Bot 與服務通知在同一個隔離操作中執行', async ({ page }) => {
  await page.goto(fixtureOrigin + '/fixture/record')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  await expect(page.getByRole('button', { name: '確認送出' })).toBeVisible()
  const result = await page.evaluate(async () => {
    // This generated module exists only in the disposable Vite fixture.
    const path = '/src/contexts/fixture/ui/record.liff.ts'
    const { capabilities } = await import(path)
    const liff = await capabilities()
    const profile = await liff.getProfile()
    const response = await fetch('/api/fixture/record', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ liffAccessToken: liff.getAccessToken() }),
    })
    const link = await liff['permanentLink.createUrlBy'](location.href)
    const permission = await liff['permission.query']('chat_message.write')
    return {
      name: profile.displayName,
      link,
      permission: permission.state,
      result: await response.json(),
      shareAvailable: liff.isApiAvailable('shareTargetPicker'),
    }
  })
  expect(result).toEqual({
    name: 'Local developer',
    link: 'https://line.me',
    permission: 'unavailable',
    shareAvailable: false,
    result: { status: 'Local developer · 4' },
  })
  await expect
    .poll(
      async () =>
        (
          await (
            await page.request.post(fixtureOrigin + '/api/fixture/record', {
              headers: { origin: fixtureOrigin },
              data: { usage: true },
            })
          ).json()
        ).status,
    )
    .toBe('1')
})

test('官方 LIFF Mock 驗證聊天授權、分享取消及裝置操作', async ({ page }) => {
  await page.goto(fixtureOrigin + '/fixture/record')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  await expect(page.getByRole('button', { name: '確認送出' })).toBeVisible()
  await page.goto(fixtureOrigin + '/lookup')
  const observations = await page.evaluate(async () => {
    const registration = '/src/contexts/fixture/ui/lookup.liff.ts'
    const composition = '/src/composition/mini-app-access.ts'
    const sdk = await (await import(composition)).miniAppSdk()
    const api = await (await import(registration)).capabilities()
    const messages = [{ type: 'text', text: 'fixture' }]
    const external = await api.sendToChat(messages)
    sdk.$mock.set((data: object) => ({
      ...data,
      isInClient: true,
      isApiAvailable: true,
      'permission.query': { state: 'granted' },
      'permission.getGrantedAll': ['profile', 'chat_message.write'],
    }))
    const sent = await api.sendToChat(messages)
    const cancelled = await api.shareMessages(messages)
    sdk.$mock.set((data: object) => ({ ...data, shareTargetPicker: { status: 'success' } }))
    const shared = await api.shareMessages(messages)
    await api.requestFriendship()
    await api['permission.requestAll']()
    await api['permanentLink.setExtraQueryParam']('fixture=1')
    await api.createShortcutOnHomeScreen({ url: location.href })
    await api.openWindow({ url: location.origin, external: true })
    await api['i18n.setLang']('en')
    const listener = () => {}
    api['subWindow.on']('close', listener)
    api['subWindow.off']('close', listener)
    const decoded = api.getDecodedIDToken()
    await api['subWindow.open']({ url: location.href })
    await api['subWindow.getAppData']()
    await api['subWindow.submit']({ fixture: true })
    await api['subWindow.cancel']()
    await api['subWindow.close']()
    const calendar = await api['calendar.getEvents']({
      startTime: new Date(0),
      endTime: new Date(86400000),
    })
    await api['calendar.showEventCreationModal']()
    const scan = await api.scanCodeV2()
    const friend = await api.getFriendship()
    const permissions = await api['permission.getGrantedAll']()
    const call = await api['activity.getCallState']()
    const recording = await api['activity.getRecordingState']()
    const environment = [
      api.getOS(),
      api.getLanguage(),
      api.getAppLanguage(),
      api.getVersion(),
      api.getLineVersion(),
      api.isSubWindow(),
    ]
    api.closeWindow()
    api.logout()
    api.login()
    return {
      decoded,
      external,
      sent,
      cancelled,
      shared,
      qr: scan.value,
      friend: friend.friendFlag,
      permissions,
      calendar: calendar.events,
      call: call.isActive,
      recording: recording.isActive,
      os: environment[0],
    }
  })
  expect(observations).toEqual({
    decoded: {},
    external: 'unavailable',
    sent: 'sent',
    cancelled: 'unconfirmed',
    shared: 'sent',
    qr: 'https://line.me',
    friend: false,
    permissions: ['profile', 'chat_message.write'],
    calendar: [],
    call: false,
    recording: false,
    os: 'web',
  })
})
