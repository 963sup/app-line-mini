import {
  loginThroughWorkspace,
  loginWithLine,
  readAccountId,
  scopedTest,
  openScopedPage,
} from '../support/browser-firebase.ts'
import { expect, test } from '@playwright/test'

test('從帳戶入口開啟 Profile 並切換可重載的資源分頁', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  await page.getByRole('button', { name: '帳戶選單' }).click()
  await page.getByRole('menuitem', { name: '個人檔案' }).click()
  await expect(page.getByRole('heading', { name: '個人檔案', exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: '個人 Repositories' })).toBeVisible()
  const contributions = page.getByRole('region', { name: 'Issue 貢獻' })
  await expect(contributions.getByRole('heading', { name: '貢獻活動' })).toBeVisible()
  await contributions.getByLabel('貢獻期間').selectOption('2024')
  await expect(contributions.getByRole('heading', { name: /2024 年建立的 Issues ·/ })).toBeVisible()
  const resources = page.getByRole('navigation', { name: '個人資源' })
  const overview = page.getByRole('region', { name: '個人 Repositories' })
  await expect(overview.getByRole('link', { name: '查看全部' })).toBeVisible()
  await resources.getByRole('link', { name: '儲存庫', exact: true }).click()
  await expect(page).toHaveURL(/tab=repositories/)
  await resources.getByRole('link', { name: '總覽' }).click()
  await expect(page.getByRole('region', { name: '公開個人檔案' })).toBeVisible()
  await resources.getByRole('link', { name: '專案' }).click()
  await expect(page).toHaveURL(
    (url) => url.pathname === '/profile' && url.searchParams.get('tab') === 'projects',
  )
  await page.reload()
  await expect(page.getByRole('heading', { name: '專案', level: 2 })).toBeVisible()
  await expect(resources.getByRole('link', { name: '專案' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await page.goBack()
  await expect(page.getByRole('region', { name: '個人資料' })).toBeVisible()
})

// 共用種子帳戶須在 Playwright 的 fixture 清理時段還原，測試本身逾時也不能污染後續登入案例。
const profileEditTest = test.extend<{ restoreName: (name: string) => void }>({
  restoreName: async ({ page, baseURL }, use) => {
    let original: string | undefined
    try {
      await use((name) => {
        original = name
      })
    } finally {
      if (original) {
        const restored = await page.request.post('/api/user/profile', {
          headers: { origin: new URL(baseURL!).origin },
          data: { action: 'rename', name: original },
        })
        expect(restored.ok()).toBe(true)
      }
    }
  },
})

profileEditTest(
  '編輯個人資料後重新載入，保留名稱與 Bio 的修改',
  async ({ page, baseURL, restoreName }) => {
    await loginThroughWorkspace(page, baseURL!)
    await page.goto('/profile')
    const profile = page.getByRole('region', { name: '個人資料' })
    restoreName(await profile.getByRole('heading', { level: 2 }).innerText())
    await profile.getByRole('button', { name: '編輯個人資料' }).click()
    await profile.getByLabel('Bio').fill('公開 Bio 驗收')
    await profile.getByLabel('顯示名稱').fill('Profile 驗收')
    await profile.getByRole('button', { name: '儲存' }).click()
    await expect(profile.getByRole('heading', { name: 'Profile 驗收' })).toBeVisible()
    await page.reload()
    await expect(profile.getByRole('heading', { name: 'Profile 驗收' })).toBeVisible()
    await expect(profile.getByText('公開 Bio 驗收', { exact: true })).toBeVisible()
    await profile.getByRole('button', { name: '編輯個人資料' }).click()
    await profile.getByLabel('Bio').fill('')
    await profile.getByRole('button', { name: '儲存' }).click()
    await expect(profile.getByRole('button', { name: '編輯個人資料' })).toBeVisible()
    await page.reload()
    await expect(profile.getByRole('button', { name: '編輯個人資料' })).toBeEnabled()
    await expect(profile.getByText('公開 Bio 驗收', { exact: true })).toHaveCount(0)
    await profile.getByRole('link', { name: '成就' }).click()
    await expect(page.getByRole('heading', { name: '已取得的成就' })).toBeVisible()
  },
)

scopedTest(
  '登入者追蹤其他使用者，重載後從雙方清單定位並取消',
  { tag: '@isolated' },
  async ({ page, request, baseURL, actorScope }) => {
    const login = await loginWithLine(request, new URL(baseURL!).origin, actorScope[1]!.token)
    const target = { id: login, name: 'Local owner' }
    await openScopedPage(page, baseURL!, actorScope[0]!)
    await expect(page.getByRole('button', { name: '帳戶選單' })).toBeVisible()
    const actor = {
      id: await readAccountId(page.request, new URL(baseURL!).origin),
      name: 'Local developer',
    }
    expect(actor.id).not.toBe(target.id)
    await page.goto('/?' + new URLSearchParams({ view: 'profile', profile: target.id }))
    await expect(page).toHaveURL(
      (url) =>
        url.pathname === '/profile/' + target.id &&
        !url.searchParams.has('view') &&
        !url.searchParams.has('profile'),
    )
    const profile = page.getByRole('region', { name: '公開個人檔案' })
    await expect(profile.getByRole('heading', { name: target.name, exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: '編輯個人資料' })).toHaveCount(0)
    await profile.getByRole('button', { name: '追蹤', exact: true }).click()
    await expect(profile.getByRole('button', { name: '取消追蹤' })).toBeVisible()
    await page.reload()
    await profile.getByRole('link', { name: '追蹤者', exact: true }).click()
    await profile.getByRole('link', { name: actor.name, exact: true }).click()
    const personal = page.getByRole('region', { name: '個人資料', exact: true })
    await expect(personal.getByRole('link', { name: /^追蹤者 \d+$/ })).toBeVisible()
    await personal.getByRole('link', { name: /^追蹤名單 [1-9]\d*$/ }).click()
    const followList = page.getByRole('region', { name: '追蹤名單' })
    await expect(followList.getByRole('link', { name: target.name, exact: true })).toBeVisible()
    await page.reload()
    await followList.getByRole('link', { name: target.name, exact: true }).click()
    await profile.getByRole('button', { name: '取消追蹤' }).click()
    await expect(profile.getByRole('button', { name: '追蹤', exact: true })).toBeVisible()
    await profile.getByRole('link', { name: '追蹤者', exact: true }).click()
    await expect(profile.getByRole('link', { name: actor.name, exact: true })).toHaveCount(0)
  },
)

scopedTest(
  '從 Profile 的每日貢獻開啟來源 Issue',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    const origin = new URL(baseURL!).origin
    await openScopedPage(page, origin, actorScope[0]!)
    const ownerId = await readAccountId(page.request, origin)
    const name = 'heatmap-' + crypto.randomUUID()
    const headers = { origin }
    const created = await page.request.post(origin + '/api/repository/', {
      headers,
      data: { ownerId, name },
    })
    expect(created.ok()).toBe(true)
    const repositoryId = (await created.json()).repository.id
    const issue = await page.request.post(
      origin + `/api/repositories/${encodeURIComponent(ownerId)}/${repositoryId}/issues`,
      {
        headers,
        data: { title: '貢獻測試', requestId: crypto.randomUUID() },
      },
    )
    expect(issue.ok()).toBe(true)
    await page.goto('/profile')
    const section = page.getByRole('region', { name: 'Issue 貢獻' })
    const date = new Date((await issue.json()).issue.createdAt).toISOString().slice(0, 10)
    await section.getByRole('button', { name: new RegExp('^' + date + ' ·') }).click()
    await section.getByRole('button', { name: name + ' · 建立了 1 個 Issue' }).click()
    await section.getByRole('link', { name: '#1 貢獻測試' }).click()
    await expect(page).toHaveURL(new RegExp('/' + repositoryId + '/issues/1$'))
  },
)

scopedTest(
  'Repositories 列顯示修改時間與 Issue 活動並可切換 Star',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    const origin = new URL(baseURL!).origin

    await openScopedPage(page, origin, actorScope[0]!)
    const ownerId = await readAccountId(page.request, origin)
    const name = 'repo-row-' + crypto.randomUUID()
    const created = await page.request.post('/api/repository/', {
      headers: { origin },
      data: { ownerId, name },
    })
    expect(created.ok()).toBe(true)
    await page.goto('/profile?tab=repositories')
    const row = page
      .getByRole('listitem')
      .filter({ has: page.getByRole('link', { name, exact: true }) })
    await expect(row.locator('time')).toHaveAttribute('datetime', /.+/)
    await expect(row.getByRole('img', { name: '近 30 天建立 0 個 Issue' })).toBeVisible()
    await row.getByRole('button', { pressed: false }).click()
    await expect(row.getByRole('button', { pressed: true })).toBeVisible()
    await page.reload()
    await expect(row.getByRole('button', { pressed: true })).toBeVisible()
    await page.getByRole('link', { name: '星標', exact: true }).click()
    const starred = page.getByRole('region', { name: '已加星的儲存庫' })
    const listName = '驗收 ' + crypto.randomUUID()
    await starred.getByLabel('清單名稱').fill(listName)
    await starred.getByRole('button', { name: '建立清單' }).click()
    const starRow = starred
      .getByRole('listitem')
      .filter({ has: page.getByRole('link', { name, exact: true }) })
    await starRow.getByText('加入清單').click()
    const membership = starRow.getByRole('checkbox', { name: listName })
    await membership.click()
    await expect(membership).toBeChecked()
    await expect(membership).toBeEnabled()
    await starred.getByRole('combobox', { name: '清單', exact: true }).selectOption(listName)
    await starred.getByLabel('搜尋星標').fill(name)
    await expect(page).toHaveURL((url) => url.searchParams.get('term') === name)
    await page.reload()
    await starred.getByRole('link', { name, exact: true }).waitFor()
    await expect(starred.getByRole('combobox', { name: '清單', exact: true })).toHaveValue(listName)
  },
)

scopedTest(
  '從 Profile 設定狀態、選擇組織與到期時間，重載後清除',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    const origin = new URL(baseURL!).origin
    const headers = { origin }
    await openScopedPage(page, baseURL!, actorScope[0]!)
    await expect(page.getByRole('button', { name: '帳戶選單' })).toBeVisible()
    const subject = await readAccountId(page.request, origin)
    const organizationId = 'organization:' + crypto.randomUUID()
    const created = await page.request.post('/api/account/manage-owners', {
      headers,
      data: { action: 'create', accountId: organizationId, name: 'Status team' },
    })
    expect(created.ok()).toBe(true)
    await page.goto('/profile')
    const profile = page.getByRole('region', { name: '個人資料' })
    const dialog = page.getByRole('dialog', { name: 'Edit status' })
    await profile.getByRole('button', { name: '設定狀態' }).click()
    await dialog.getByRole('button', { name: '🎯 Focusing' }).click()
    await expect(dialog.getByRole('textbox', { name: "What's happening" })).toHaveValue('Focusing')
    await dialog.getByRole('checkbox', { name: 'Busy' }).click()
    await dialog.getByLabel('Expiration').selectOption('1-hour')
    await dialog.getByLabel('Visible to').selectOption(organizationId)
    await dialog.getByRole('button', { name: '設定狀態' }).click()
    await expect(dialog).toHaveCount(0)
    await page.reload()
    await expect(profile.getByRole('button', { name: 'Edit status' })).toContainText('Focusing')
    await expect(profile.getByRole('button', { name: 'Edit status' })).toContainText('Busy')
    await profile.getByRole('button', { name: 'Edit status' }).click()
    await expect(dialog.getByLabel('Visible to')).toHaveValue(organizationId)
    await expect(dialog.getByLabel('Expiration')).toHaveValue('keep')
    await dialog.getByRole('button', { name: 'Clear status' }).click()
    await expect(profile.getByRole('button', { name: '設定狀態' })).toBeVisible()

    const invalid = await page.request.post('/api/user/profile', {
      headers,
      data: { action: 'clear-status', expectedSubject: subject + '-other' },
    })
    expect(invalid.status()).toBe(403)
  },
)

test('帳戶選單開啟狀態、建立可分享 Gist 並刊登贊助頁', async ({ page, baseURL }) => {
  test.setTimeout(90_000)
  await loginThroughWorkspace(page, baseURL!)
  const menu = page.getByRole('button', { name: '帳戶選單' })
  await menu.click()
  await expect(page.getByRole('menu').getByRole('menuitem')).toHaveText([
    'Local developer',
    '設定狀態',
    '個人檔案',
    '儲存庫',
    '星標',
    '程式碼片段',
    '積分',
    '組織',
    '企業',
    '贊助',
    '設定',
    '介面語言',
    '登出',
  ])
  const originalUrl = page.url()
  await page.getByRole('menuitem', { name: '設定狀態', exact: true }).click()
  const status = page.getByRole('dialog', { name: 'Edit status' })
  await expect(status).toBeVisible()
  await expect(page).toHaveURL(originalUrl)
  await status.getByLabel("What's happening").fill('Menu status')
  await status.getByRole('button', { name: '設定狀態' }).click()
  await expect(status).toHaveCount(0)
  await expect(page).toHaveURL(originalUrl)
  await expect(menu).toBeFocused()
  await menu.click()
  await page.getByRole('menuitem', { name: '設定狀態', exact: true }).click()
  await expect(status.getByLabel("What's happening")).toHaveValue('Menu status')
  await status.getByRole('button', { name: 'Clear status' }).click()
  await expect(status).toHaveCount(0)
  await expect(page).toHaveURL(originalUrl)

  await menu.click()
  await page.getByRole('menuitem', { name: '程式碼片段', exact: true }).click()
  await page.getByRole('button', { name: 'Create a gist' }).click()
  const create = page.getByRole('dialog', { name: 'Create a gist' })
  await create.getByLabel('名稱').fill('示範片段')
  await create.getByLabel('檔名').fill('example.txt')
  await create.getByLabel('內容').fill('<p>純文字</p>')
  await create.getByRole('checkbox', { name: '公開給已登入的使用者' }).check()
  await create.getByRole('button', { name: '儲存 Gist' }).click()
  await expect(page).toHaveURL(/owner=.*gist=|gist=.*owner=/)
  await page.reload()
  await expect(page.locator('pre code')).toHaveText('<p>純文字</p>')
  await expect(page.getByText('公開', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '刪除', exact: true }).click()
  await page.getByRole('button', { name: '確認刪除' }).click()
  await expect(page.getByText('目前沒有 Gists。')).toBeVisible()

  await menu.click()
  await page.getByRole('menuitem', { name: '贊助', exact: true }).click()
  await page.getByRole('button', { name: 'Get sponsored' }).first().click()
  const publish = page.getByRole('dialog', { name: '設定贊助頁' })
  await publish.getByLabel('外部贊助網址').fill('https://example.com/support')
  await publish.getByRole('button', { name: '刊登贊助頁' }).click()
  const discovery = page.getByRole('region', { name: '尋找贊助對象' })
  await expect(discovery.getByRole('link', { name: '前往贊助頁' })).toHaveAttribute(
    'href',
    'https://example.com/support',
  )
  await discovery.getByRole('button', { name: '收藏', exact: true }).click()
  await expect(
    page.getByRole('region', { name: '已收藏的贊助頁' }).getByRole('link', { name: '前往贊助頁' }),
  ).toBeVisible()
  await page.getByRole('button', { name: '編輯贊助頁' }).click()
  await publish.getByRole('button', { name: '下架贊助頁' }).click()
  await expect(discovery.getByRole('link', { name: '前往贊助頁' })).toHaveCount(0)
})

/** The Gist visibility checkbox must not inherit the Rich Menu mode label in either locale. */
scopedTest('Gist 公開設定在兩種語系具有正確語義', async ({ page, baseURL, actorScope }) => {
  const origin = new URL(baseURL!).origin
  const subject = actorScope[0]!.accountId
  await openScopedPage(page, origin, actorScope[0]!)
  for (const [locale, label] of [
    ['zh-TW', '公開給已登入的使用者'],
    ['en', 'Public to signed-in users'],
  ] as const) {
    const response = await page.request.post(origin + '/api/user/profile', {
      headers: { origin },
      data: { action: 'set-interface-locale', expectedSubject: subject, locale },
    })
    expect(response.ok()).toBe(true)
    await page.goto(origin + '/gists')
    await expect(page.locator('html')).toHaveAttribute('lang', locale)
    await page.getByRole('button', { name: 'Create a gist', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Create a gist' })
    const visibility = dialog.getByRole('checkbox', { name: label, exact: true })
    await expect(visibility).toBeVisible()
    await expect(visibility).not.toBeChecked()
    await visibility.check()
    await expect(visibility).toBeChecked()
    await expect(dialog.getByRole('checkbox', { name: /六格選單|Six-tile menu/ })).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
  }
})
