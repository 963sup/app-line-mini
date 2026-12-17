import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import {
  loginThroughWorkspace,
  loginWithLine,
  openScopedPage,
  readAccountId,
  scopeBrowserContext,
  scopedTest,
} from '../support/browser-firebase.ts'

// The directory bounds each prefix search. Other test scopes share these display names.
async function registerPickerHandle(page: Page, uid: string) {
  const handle = 'guest-' + crypto.randomUUID().replaceAll('-', '')
  const result = await page.evaluate(
    async ({ subject, username }) => {
      const path = '/src/routes/functions/account/username/change-username.functions.ts'
      const { run } = await import(path)
      return run({
        data: {
          subject,
          target: { kind: 'User', id: subject },
          username,
          expectedVersion: 0,
          requestId: crypto.randomUUID(),
        },
      })
    },
    { subject: uid, username: handle },
  )
  expect(result).toMatchObject({ status: 'ok', username: handle })
  return '@' + handle
}

scopedTest(
  '個人庫具名讀者從直接網址重讀，無法取得文件，撤權後移除庫名',
  async ({ page, request, browser, baseURL, actorScope, scope }) => {
    const origin = new URL(baseURL!).origin,
      headers = { origin }
    const ownerId = await loginWithLine(request, origin, actorScope[1].token)
    await openScopedPage(page, origin, actorScope[0])
    const uid = await readAccountId(page.request, origin)
    const name = 'Named-' + crypto.randomUUID()
    const created = await request.post('/api/repository/', { headers, data: { ownerId, name } })
    expect(created.ok()).toBe(true)
    const repositoryId = (await created.json()).repository.id
    const target = { ownerId, repositoryId, uid }
    test.slow()
    const managerContext = await browser.newContext({ baseURL })
    await scopeBrowserContext(managerContext, origin, scope)
    try {
      const manager = await managerContext.newPage()
      await loginThroughWorkspace(manager, origin, 'Local owner')
      await manager.goto('/repositories/' + ownerId + '/' + repositoryId + '/settings')
      await manager.getByRole('link', { name: '權限', exact: true }).click()
      const handle = await registerPickerHandle(page, uid)
      await manager.getByLabel('搜尋協作者').fill(handle)
      await manager
        .locator('[data-account="' + uid + '"]')
        .getByRole('button', { name: 'Local developer · ' + handle, exact: true })
        .click()
      await manager.getByRole('button', { name: '授予摘要讀權' }).click()
      const reader = manager
        .getByRole('region', { name: '權限', exact: true })
        .getByRole('listitem')
        .filter({ has: manager.locator('[data-person="' + uid + '"]') })
      await expect(reader).toBeVisible()
      await page.goto('/repositories/' + ownerId + '/' + repositoryId + '/content/documents')
      const title = page.getByRole('heading', { name, exact: true })
      await expect(title).toBeVisible()
      await page.reload()
      await expect(title).toBeVisible()
      await expect(page.getByRole('navigation', { name: '儲存庫', exact: true })).toHaveCount(0)
      expect(
        (
          await page.request.post('/api/repository/manage-access', {
            headers,
            data: { ...target, action: 'inspect-direct' },
          })
        ).status(),
      ).toBe(403)
      await reader.getByRole('button', { name: '撤回摘要讀權' }).click()
      await expect(reader).toHaveCount(0)
      await expect(title).toHaveCount(0)
      await page.reload()
      await expect(title).toHaveCount(0)
    } finally {
      await managerContext.close()
    }
  },
)

scopedTest(
  '管理者從 Settings 送出邀請，受邀者從 Notifications 接受後才能開啟單庫',
  { tag: '@isolated' },
  async ({ browser, page, baseURL, actorScope, scope }) => {
    // 同一旅程跨兩個瀏覽器工作階段，涵蓋邀請、接受、寫入及即時撤權。
    test.slow()
    const origin = new URL(baseURL!).origin
    await openScopedPage(page, origin, actorScope[0])
    const ownerId = await readAccountId(page.request, origin)
    const name = 'Invite-' + crypto.randomUUID()
    const res = await page.request.post('/api/repository/', {
      headers: { origin },
      data: { ownerId, name },
    })
    expect(res.ok()).toBe(true)
    const id = (await res.json()).repository.id
    const path = '/repositories/' + ownerId + '/' + id
    await page.goto(path + '/settings')
    await page.getByRole('link', { name: '權限', exact: true }).click()
    const context = await browser.newContext({ baseURL })
    await scopeBrowserContext(context, origin, scope)
    try {
      const guest = await context.newPage()
      const uid = await loginThroughWorkspace(guest, origin, 'Local owner')
      expect(uid).toBe(actorScope[1].accountId)
      const handle = await registerPickerHandle(guest, uid)
      await page.getByLabel('搜尋受邀者').fill(handle)
      await page
        .locator('[data-account="' + uid + '"]')
        .getByRole('button', { name: 'Local owner · ' + handle, exact: true })
        .click()
      await page.getByLabel('邀請權限').selectOption('write')
      await page.getByRole('button', { name: '送出邀請' }).click()
      await expect(page.getByText(/待接受/)).toBeVisible()
      await guest.goto(path)
      await expect(guest.getByRole('alert').filter({ hasText: 'forbidden' })).toBeVisible()
      await guest.goto('/notifications')
      const received = guest.getByRole('region', { name: '收到的邀請' })
      const row = received.getByRole('listitem').filter({ hasText: id })
      await expect(row).toContainText(name)
      await guest
        .getByRole('navigation', { name: '通知檢視' })
        .getByRole('button', { name: '邀請', exact: true })
        .click()
      await expect(guest).toHaveURL(/panel=invitations/)
      await expect(row).toContainText(name)
      await expect(row).toContainText('邀請權限: write')
      await row.getByRole('button', { name: '接受邀請' }).click()
      await expect(row).toContainText('已接受')
      await guest.reload()
      await expect(row).toContainText('已接受')
      await row.getByRole('link', { name: '開啟 Repository' }).click()
      await expect(guest).toHaveURL((url) => url.pathname === path + '/content/documents')
      await guest
        .getByRole('navigation', { name: '儲存庫', exact: true })
        .getByRole('link', { name: '議題', exact: true })
        .click()
      await guest.getByText('New issue', { exact: true }).click()
      const title = '協作者成果-' + crypto.randomUUID()
      await guest.getByLabel('Issue 標題').fill(title)
      await guest.getByRole('button', { name: '建立 Issue', exact: true }).click()
      await expect(guest.getByRole('button', { name: '#1 ' + title + ' · 開啟' })).toBeVisible()
      await page.getByRole('button', { name: '移除協作授權' }).click()
      await expect(guest.getByRole('navigation', { name: '儲存庫', exact: true })).toHaveCount(0)
      await guest.reload()
      await expect(guest.getByRole('alert').filter({ hasText: 'forbidden' })).toBeVisible()
      const [issues] = await Promise.all([
        page.waitForResponse(
          (response) =>
            response.request().method() === 'GET' &&
            new URL(response.url()).pathname === '/api' + path + '/issues',
        ),
        page.goto(path + '/issues'),
      ])
      expect(issues.ok()).toBe(true)
      await expect(page.getByRole('button', { name: '#1 ' + title + ' · 開啟' })).toBeVisible()
    } finally {
      await context.close()
    }
  },
)

scopedTest(
  'People 依企業歸屬去重外部協作者，直接網址、重載與撤銷同步',
  async ({ page, request, baseURL, actorScope }) => {
    test.setTimeout(120_000)
    const origin = new URL(baseURL!).origin,
      headers = { origin }
    const uid = await loginWithLine(request, origin, actorScope[1].token)
    await openScopedPage(page, origin, actorScope[0])
    const ownerId = 'organization:' + crypto.randomUUID(),
      enterpriseId = 'enterprise:' + crypto.randomUUID()
    const post = async (path: string, data: object) => {
      const response = await page.request.post('/api/' + path, { headers, data })
      expect(response.ok()).toBe(true)
      return response.json()
    }
    await post('account/manage-owners', {
      action: 'create',
      accountId: ownerId,
      name: 'Governance ' + crypto.randomUUID(),
    })
    await post('account/manage-owners', {
      action: 'create',
      accountId: enterpriseId,
      organizationId: ownerId,
      name: 'Enterprise ' + crypto.randomUUID(),
    })
    const ids: Array<string> = []
    for (let index = 0; index < 2; index++) {
      const { repository } = await post('repository/', { ownerId, name: 'Source ' + index })
      ids.push(repository.id)
      await post('repository/manage-access', {
        ownerId,
        repositoryId: repository.id,
        action: 'set-role',
        role: 'read',
        version: 0,
        uid,
      })
    }
    await test.step('組織庫的 People 顯示有效角色、搜尋和外部協作者', async () => {
      const path = '/repositories/' + encodeURIComponent(ownerId) + '/' + ids[0]
      await page.goto(path + '/pulse')
      await page
        .getByRole('navigation', { name: '儲存庫洞察' })
        .getByRole('link', { name: '人員', exact: true })
        .click()
      await expect(page).toHaveURL(/\/insights\/people$/)
      const people = page.getByRole('list', { name: '具儲存庫存取權的人員' })
      await expect(people.getByRole('listitem')).toHaveCount(2)
      await expect(
        people.getByRole('listitem').filter({ hasText: 'Local developer' }),
      ).toContainText('管理')
      await page.getByRole('button', { name: '外部協作者' }).click()
      await expect(people.getByRole('listitem')).toHaveCount(1)
      const collaborator = people.getByRole('link', { name: 'Local owner' })
      await expect(collaborator).toHaveAttribute('href', new RegExp('/profile/' + uid))
      const search = page.getByRole('searchbox', { name: '搜尋使用者' })
      await search.fill('missing')
      await expect(page.getByText('找不到符合條件的人員。')).toBeVisible()
      await search.fill('local OWNER')
      await expect(collaborator).toBeVisible()
      await page.reload()
      await expect(people.getByRole('listitem')).toHaveCount(2)
      const response = await request.post('/api/repository/manage-access', {
        headers,
        data: { action: 'inspect-direct', ownerId, repositoryId: ids[0] },
      })
      expect(response.status()).toBe(403)
    })

    await test.step('個人庫的洞察沒有 People 入口', async () => {
      const personalOwnerId = await readAccountId(page.request, origin)
      const { repository } = await post('repository/', {
        ownerId: personalOwnerId,
        name: 'Personal ' + crypto.randomUUID(),
      })
      const path = '/repositories/' + encodeURIComponent(personalOwnerId) + '/' + repository.id
      await page.goto(path + '/pulse')
      const insights = page.getByRole('navigation', { name: '儲存庫洞察' })
      await expect(insights.getByRole('link', { name: '活動', exact: true })).toBeVisible()
      await expect(insights.getByRole('link', { name: '人員', exact: true })).toHaveCount(0)
      await page.goto(path + '/insights/people')
      await expect(page.getByRole('heading', { name: '找不到頁面', exact: true })).toBeVisible()
    })

    for (const [path, id] of [
      ['enterprises', enterpriseId],
      ['organizations', ownerId],
    ]) {
      await page.goto(
        '/' +
          path +
          '/' +
          encodeURIComponent(id) +
          '?' +
          new URLSearchParams({ workspace: id, section: 'people', people: 'outside' }),
      )
      const panel = page.getByRole('tabpanel', { name: '外部協作者', exact: true })
      await expect(panel.locator('[data-person="' + uid + '"]')).toBeVisible()
      await expect(panel.locator('ul ul').getByRole('link')).toHaveCount(2)
      await page.reload()
      await expect(panel.locator('[data-person="' + uid + '"]')).toBeVisible()
    }
    for (const repositoryId of ids)
      await post('repository/manage-access', {
        ownerId,
        repositoryId,
        action: 'set-role',
        role: null,
        version: 1,
        uid,
      })
    await expect(page.getByRole('tabpanel', { name: '外部協作者', exact: true })).toContainText(
      '尚無外部協作者。',
      { timeout: 20_000 },
    )
  },
)

scopedTest(
  '單次邀請連結明示摘要讀權，接受與重載後仍無法讀取工作事項',
  async ({ browser, page, baseURL, scope }) => {
    const origin = new URL(baseURL!).origin
    const context = await browser.newContext({ baseURL })
    await scopeBrowserContext(context, origin, scope)
    try {
      const guest = await context.newPage()
      await loginThroughWorkspace(page, origin)
      const ownerId = await readAccountId(page.request, origin)
      const name = 'Share-' + crypto.randomUUID()
      const created = await page.request.post('/api/repository/', {
        headers: { origin },
        data: { ownerId, name },
      })
      expect(created.ok()).toBe(true)
      const id = (await created.json()).repository.id
      const path = '/repositories/' + ownerId + '/' + id
      await page.goto(path + '/settings')
      await page.getByRole('link', { name: '權限', exact: true }).click()
      await page.getByRole('button', { name: '建立摘要邀請連結' }).click()
      const link = await page.getByLabel('複製邀請連結').inputValue()
      const issues = '/api' + path + '/issues/'
      expect((await page.request.get(issues)).status()).toBe(200)
      // Simulate the initial registration gate only. Resume through the real Emulator exchange.
      await guest.route(
        '**/api/firebase-token',
        (route) => route.fulfill({ status: 403, json: { canRegister: true } }),
        { times: 1 },
      )
      await guest.goto(link)
      await guest.getByLabel('本機模擬的 LINE 使用者').selectOption({ label: 'Local owner' })
      await guest.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
      await expect(guest.getByText(/請在 LINE 官方帳號的私聊輸入/)).toBeVisible()
      await expect(guest).toHaveURL(link)
      await guest.evaluate(() => window.dispatchEvent(new Event('focus')))
      await expect(guest.getByRole('heading', { name: '儲存庫存取邀請' })).toBeVisible()
      await expect(guest.getByText(name, { exact: false })).toContainText('摘要讀取')
      expect((await guest.request.get(issues)).status()).toBe(404)
      await guest.reload()
      await guest.getByRole('button', { name: '接受邀請', exact: true }).click()
      await guest.getByRole('link', { name: '開啟儲存庫' }).click()
      const summary = guest.getByRole('heading', { name, exact: true })
      const contents = guest.getByRole('navigation', { name: '儲存庫', exact: true })
      await expect(summary).toBeVisible()
      await expect(contents).toHaveCount(0)
      await guest.reload()
      await expect(summary).toBeVisible()
      await expect(contents).toHaveCount(0)
      expect((await guest.request.get(issues)).status()).toBe(404)
    } finally {
      await context.close()
    }
  },
)
