import { lineEntries } from '../../src/environments/line.ts'
import {
  loginThroughWorkspace,
  loginWithLine,
  openScopedPage,
  readAccountId,
  scopeBrowserContext,
  scopedTest,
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
    const login = await loginWithLine(request, new URL(baseURL!).origin, actorScope[1].token)
    const target = { id: login, name: 'Local owner' }
    await openScopedPage(page, baseURL!, actorScope[0])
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
    await openScopedPage(page, origin, actorScope[0])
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
    await expect(
      page
        .getByRole('navigation', { name: '儲存庫', exact: true })
        .getByRole('link', { name: '設定', exact: true }),
    ).toHaveAttribute('href', new RegExp('/' + repositoryId + '/settings$'))
  },
)

scopedTest(
  'Repositories 列顯示修改時間與 Issue 活動並可切換 Star',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    const origin = new URL(baseURL!).origin

    await openScopedPage(page, origin, actorScope[0])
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
    await page.getByRole('link', { name: '收藏', exact: true }).click()
    const starred = page.getByRole('region', { name: '已收藏的儲存庫' })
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
    await starred.getByLabel('搜尋收藏').fill(name)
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
    await openScopedPage(page, baseURL!, actorScope[0])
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
    '收藏',
    '程式碼片段',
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
  const subject = actorScope[0].accountId
  await openScopedPage(page, origin, actorScope[0])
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

scopedTest(
  'Username 補填、改名與組織占名共用同一命名空間',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    const origin = new URL(baseURL!).origin
    test.slow()
    const expectShare = async (path: string) => {
      const link = page.getByRole('link', { name: '透過 LINE 分享', exact: true })
      await expect(link).toHaveAttribute(
        'href',
        'https://line.me/R/share?text=' +
          encodeURIComponent('https://miniapp.line.me/' + lineEntries.miniApp.liffId + path),
      )
    }
    const name = 'p3-' + crypto.randomUUID().replaceAll('-', '')
    const editorRequests: Array<string> = []
    page.on('request', (request) => {
      const url = decodeURIComponent(request.url())
      if (url.includes('username-editor') || url.includes('username.functions'))
        editorRequests.push(url)
    })
    await openScopedPage(page, baseURL!, actorScope[0])
    await page.goto('/profile')
    const open = page.getByText('公開 ID 設定', { exact: true })
    await expect(open).toBeVisible()
    expect(editorRequests).toHaveLength(0)
    await open.click()
    const input = page.getByRole('textbox', { name: '公開 ID', exact: true })
    const save = page.getByRole('button', { name: '儲存公開 ID' })
    await expect(page.getByText('尚未設定公開 ID。')).toBeVisible()
    const requests = editorRequests.length
    expect(requests).toBeGreaterThan(0)
    await input.fill('api')
    await expect(input).toHaveAttribute('aria-invalid', 'true')
    await expect(save).toBeDisabled()
    await input.fill(name.toUpperCase())
    expect(editorRequests.length).toBe(requests)
    await save.click()
    await expect(input).toHaveValue(name)
    await input.fill(name + '2')
    await save.click()
    await expect(page.getByText('目前的公開 ID 為 ' + name + '2', { exact: true })).toBeVisible()
    await page.reload()
    await open.click()
    await expect(input).toHaveValue(name + '2')
    await expectShare('/' + name + '2')
    await page.getByRole('link', { name: '/' + name + '2', exact: true }).click()
    await expect(page.getByRole('heading', { name: name + '2', exact: true })).toBeVisible()
    await expect(page.getByRole('region', { name: '公開個人檔案' })).toBeVisible()
    await page.goBack()
    await expect(open).toBeVisible()
    await page.goto('/' + name.toUpperCase() + '?tab=followers&next=https://example.org#ignored')
    await expect(page).toHaveURL(origin + '/' + name + '2?tab=followers')
    await page.reload()
    await expect(page.getByRole('heading', { name: name + '2', exact: true })).toBeVisible()
    await page.goBack()
    await expect(page).toHaveURL(origin + '/profile')
    const ownerId = actorScope[0].accountId
    const repository = await page.request.post('/api/repository/', {
      headers: { origin },
      data: { ownerId, name: '中文專案' },
    })
    expect(repository.ok()).toBe(true)
    const repoId = (await repository.json()).repository.id
    await page.goto('/repositories/' + ownerId + '/' + repoId + '/settings')
    const slug = page.getByRole('textbox', { name: '儲存庫名稱（網址）' })
    const submit = page.getByRole('button', { name: '儲存網址' })
    await slug.fill('a--b')
    await expect(slug).toHaveAccessibleDescription(/1–100/)
    await expect(slug).toHaveAttribute('aria-invalid', 'true')
    await expect(submit).toBeDisabled()
    await slug.fill('Old_Project')
    await expect(slug).not.toHaveAttribute('aria-invalid', 'true')
    await submit.click()
    await expect(slug).toHaveValue('old_project')
    const other = await page.context().newPage()
    try {
      await openScopedPage(other, page.url(), actorScope[0])
      const stale = other.getByRole('textbox', { name: '儲存庫名稱（網址）' })
      await expect(stale).toHaveValue('old_project')
      await stale.fill('outdated')
      await slug.fill('Next')
      await expectShare('/' + name + '2/old_project')
      await submit.click()
      await expect(page.getByRole('link', { name: '/' + name + '2/next' })).toBeVisible()
      await expectShare('/' + name + '2/next')
      const resubmit = other.getByRole('button', { name: '儲存網址' })
      await resubmit.click()
      await expect(other.getByRole('link', { name: '/' + name + '2/next' })).toBeVisible()
      await expect(resubmit).toBeDisabled()
      await other
        .locator('form')
        .filter({ has: stale })
        .getByRole('button', { name: '取消', exact: true })
        .click()
      await expect(stale).toHaveValue('next')
    } finally {
      await other.close()
    }
    const unassigned = await page.request.post('/api/repository/', {
      headers: { origin },
      data: { ownerId, name: '中文專案備份' },
    })
    expect(unassigned.ok()).toBe(true)
    const unnamedId = (await unassigned.json()).repository.id
    const batches: Array<string> = []
    page.on('request', (request) => {
      const body = request.postData()
      if (request.method() === 'POST' && body?.includes('targets')) batches.push(body)
    })
    const row = page.locator('.resource-list').getByRole('link', { name: '中文專案', exact: true })
    const fallback = page
      .locator('.resource-list')
      .getByRole('link', { name: '中文專案備份', exact: true })
    const canonical = '/' + name + '2/next'
    await page.goto(canonical + '/settings?panel=integrations')
    await expect(page).toHaveURL(origin + canonical + '/settings?panel=integrations')
    await page.reload()
    await expect(page.getByRole('navigation', { name: '儲存庫設定' })).toBeVisible()
    await expect(page).toHaveURL(origin + canonical + '/settings?panel=integrations')
    batches.length = 0
    await page.goto('/repositories/' + ownerId)
    await expect(row).toHaveAttribute('href', canonical)
    await expect(fallback).toHaveAttribute(
      'href',
      new RegExp('/repositories/' + ownerId + '/' + unnamedId),
    )
    expect(batches.some((body) => body.includes(repoId) && body.includes(unnamedId))).toBe(true)
    batches.length = 0
    await page.goto('/search?' + new URLSearchParams({ term: '中文專案', kind: 'repository' }))
    await expect(row).toHaveAttribute('href', canonical)
    await expect(fallback).toHaveAttribute(
      'href',
      new RegExp('/repositories/' + ownerId + '/' + unnamedId),
    )
    expect(batches.some((body) => body.includes(repoId) && body.includes(unnamedId))).toBe(true)
    await row.click()
    await expect(page).toHaveURL(origin + canonical)
    await expect(page.getByText('中文專案', { exact: true }).first()).toBeVisible()
    await page.goBack()
    await expect(row).toHaveAttribute('href', canonical)
    await page.goto('/' + name + '/OLD_PROJECT?next=https://example.org#ignored')
    await expect(page).toHaveURL(origin + '/' + name + '2/next')
    await expect(page.getByText('中文專案', { exact: true }).first()).toBeVisible()
    await page.reload()
    await expect(page.getByText('中文專案', { exact: true }).first()).toBeVisible()
    await expect(page).toHaveURL(origin + '/' + name + '2/next')
    const id = 'organization:' + crypto.randomUUID()
    const created = await page.request.post('/api/account/manage-owners', {
      headers: { origin },
      data: { action: 'create', accountId: id, name: 'Username test' },
    })
    expect(created.ok()).toBe(true)
    await page.goto(
      '/organizations/' + encodeURIComponent(id) + '?' + new URLSearchParams({ workspace: id }),
    )
    await page.getByRole('tab', { name: '設定', exact: true }).click()
    await open.click()
    await input.fill(name)
    await save.click()
    await expect(page.getByText('此 ID 已被使用，請換一個。')).toBeVisible()
    await input.fill(name + '3')
    await save.click()
    await expect(page.getByText('目前的公開 ID 為 ' + name + '3', { exact: true })).toBeVisible()
    await expectShare('/' + name + '3')
    await page.getByRole('link', { name: '/' + name + '3', exact: true }).click()
    await expect(page.getByRole('heading', { name: name + '3', exact: true })).toBeVisible()
    await expect(
      page.locator('a').filter({ hasText: '組織' }).filter({ hasNotText: '切換' }).last(),
    ).toHaveAttribute('href', /organizations/)
    const teamId = crypto.randomUUID()
    const team = await page.request.post('/api/account/manage-teams', {
      headers: { origin },
      data: {
        action: 'create',
        accountId: id,
        teamId: id + '/' + teamId,
        expectedVersion: 1,
        name: '開發組',
      },
    })
    expect(team.ok()).toBe(true)
    await page.goto(
      '/organizations/' +
        encodeURIComponent(id) +
        '/teams/' +
        teamId +
        '/settings?' +
        new URLSearchParams({ workspace: id }),
    )
    const edit = page.getByText('自訂網址', { exact: true })
    await edit.click()
    await page.getByRole('textbox', { name: '網址代稱' }).fill('Next')
    await submit.click()
    await expectShare('/orgs/' + name + '3/teams/next')
    await page.getByRole('link', { name: '/orgs/' + name + '3/teams/next' }).click()
    await expect(page.getByRole('heading', { name: '開發組', exact: true })).toBeVisible()
    await expect(page).toHaveURL(origin + '/orgs/' + name + '3/teams/next')
    await page.reload()
    await expect(page.getByRole('heading', { name: '開發組', exact: true })).toBeVisible()
    await page.goBack()
    await expect(edit).toBeVisible()
    await expect(page).toHaveURL((url) => url.pathname.endsWith('/teams/' + teamId + '/settings'))
    await page.goto(
      '/organizations/' +
        encodeURIComponent(id) +
        '?' +
        new URLSearchParams({ workspace: id, section: 'teams' }),
    )
    const listed = page.getByRole('link', { name: '開發組', exact: true })
    await expect(listed).toHaveAttribute('href', '/orgs/' + name + '3/teams/next')
    await listed.click()
    await expect(page.getByRole('heading', { name: '開發組', exact: true })).toBeVisible()
  },
)

scopedTest(
  '子資源公開網址保留種類、編號及歷史名稱，重載仍開啟原資源',
  async ({ page, baseURL, actorScope, browser, scope }) => {
    test.slow()
    const origin = new URL(baseURL!).origin
    const actor = actorScope[0]
    await openScopedPage(page, origin, actor)
    const ownerId = actor.accountId
    const headers = { origin }
    const created = await page.request.post('/api/repository/', {
      headers,
      data: { ownerId, name: 'Public routes' },
    })
    expect(created.ok()).toBe(true)
    const repositoryId = (await created.json()).repository.id
    const path = '/repositories/' + encodeURIComponent(ownerId) + '/' + repositoryId
    const api = '/api' + path
    const username = 'item-' + crypto.randomUUID().replaceAll('-', '')
    const setup = await page.evaluate(
      async ({ subject, repositoryId: inputRepositoryId, username: inputUsername }) => {
        const names = '/src/routes/functions/account/username/change-username.functions.ts'
        const slugs = '/src/routes/functions/account/slugs/slugs.functions.ts'
        const threads =
          '/src/routes/functions/repository/discussion/manage-discussions.functions.ts'
        const name = await import(names),
          slug = await import(slugs),
          discussion = await import(threads)
        const requestId = () => crypto.randomUUID()
        const results = []
        for (const version of [0, 1]) {
          const common = { subject, expectedVersion: version }
          results.push(
            await name.run({
              data: {
                ...common,
                target: { kind: 'User', id: subject },
                username: version ? inputUsername : inputUsername + 'a',
                requestId: requestId(),
              },
            }),
          )
          results.push(
            await slug.run({
              data: {
                ...common,
                ownerId: subject,
                id: inputRepositoryId,
                generation: '0',
                collection: 'Repository',
                action: 'change',
                slug: version ? 'new' : 'old',
                requestId: requestId(),
              },
            }),
          )
        }
        const categoryId = requestId()
        const currentScope = { subject, repositoryId: inputRepositoryId }
        results.push(
          await discussion.run({
            data: {
              ...currentScope,
              action: 'create-category',
              id: categoryId,
              name: 'News',
              format: 'open',
            },
          }),
        )
        results.push(
          await discussion.run({
            data: {
              ...currentScope,
              action: 'start',
              id: requestId(),
              categoryId,
              title: 'Thread one',
              body: 'Discussion content',
            },
          }),
        )
        return results.map((r) => r.status)
      },
      { subject: ownerId, repositoryId, username },
    )
    expect(setup).toEqual(Array(6).fill('ok'))
    const issue = await page.request.post(api + '/issues/', {
      headers,
      data: { title: 'Issue one', requestId: crypto.randomUUID() },
    })
    expect(issue.ok()).toBe(true)
    const canonical = '/' + username + '/new/'
    const historical = '/' + username.toUpperCase() + 'A/OLD/'
    const share = page.getByRole('link', { name: '透過 LINE 分享', exact: true })
    const expectItemShare = (item: string) =>
      expect(share).toHaveAttribute(
        'href',
        'https://line.me/R/share?text=' +
          encodeURIComponent(
            'https://miniapp.line.me/' + lineEntries.miniApp.liffId + canonical + item,
          ),
      )
    const noise = '?pull=99&next=https://example.org#ignored'
    await page.goto(path + '/issues')
    const link = page.getByRole('link', { name: '查看 #1', exact: true })
    await expect(link).toHaveAttribute('href', canonical + 'issues/1')
    await link.click()
    const heading = page.getByRole('heading', { name: /Issue one/ })
    await expect(heading).toBeVisible()
    await expect(page).toHaveURL(origin + canonical + 'issues/1')
    await page.goBack()
    await expect(link).toHaveAttribute('href', canonical + 'issues/1')
    await page.goto(historical + 'issues/1' + noise)
    await expect(heading).toBeVisible()
    await expect(page).toHaveURL(origin + canonical + 'issues/1')
    await expectItemShare('issues/1')
    await page.reload()
    await expect(heading).toBeVisible()
    await page.goto(path + '/discussions')
    const thread = page.getByRole('link', { name: '#1 Thread one' })
    await expect(thread).toHaveAttribute('href', canonical + 'discussions/1')
    await thread.click()
    await expect(page.getByText('Discussion content', { exact: true })).toBeVisible()
    await expect(page).toHaveURL(origin + canonical + 'discussions/1')
    await expectItemShare('discussions/1')
    await page.reload()
    await expect(page.getByText('Discussion content', { exact: true })).toBeVisible()
    const write = async (data: object) => {
      const r = await page.request.post(api + '/version-control', {
        headers,
        data: { ...data, subject: ownerId, requestId: crypto.randomUUID() },
      })
      expect(r.ok()).toBe(true)
      return r.json()
    }
    const { commitId: base } = await write({
      action: 'push',
      branch: 'main',
      expectedHeadCommitId: null,
      resourceId: 'sample',
      message: 'initial',
      content: 'base',
    })
    const fork = await write({
      action: 'fork',
      branch: 'main',
      expectedHeadCommitId: base,
      name: 'Unassigned fork',
    })
    expect(fork.status).toBe('ok')
    const forkPath = '/repositories/' + encodeURIComponent(ownerId) + '/' + fork.repositoryId
    await page.goto(forkPath + '/content/documents')
    const upstream = page.getByRole('link', { name: 'upstream', exact: true }).first()
    await expect(upstream).toHaveAttribute('href', canonical.slice(0, -1))
    await upstream.click()
    await expect(page).toHaveURL(origin + canonical.slice(0, -1))
    await page.goto(canonical + 'fork')
    await expect(
      page.getByRole('link', { name: 'Unassigned fork', exact: true }).last(),
    ).toHaveAttribute('href', forkPath + '/content/documents')
    await write({
      action: 'create-branch',
      name: 'draft',
      sourceBranch: 'main',
      expectedHeadCommitId: base,
    })
    const { commitId: head } = await write({
      action: 'push',
      branch: 'draft',
      expectedHeadCommitId: base,
      resourceId: 'sample',
      message: 'change',
      content: 'draft',
    })
    await write({
      action: 'create-pull',
      baseBranch: 'main',
      expectedBaseCommitId: base,
      headRepositoryId: repositoryId,
      headOwnerId: ownerId,
      headBranch: 'draft',
      expectedHeadCommitId: head,
      title: 'Review one',
    })
    await page.goto(path + '/pulse')
    await page.getByText(/合併請求活動 · 1/).click()
    const pullLink = page.getByRole('link', { name: '#1 Review one' })
    await expect(pullLink).toHaveAttribute('href', canonical + 'pull/1')
    await pullLink.click()
    await expect(page.locator('#pull-1[open]')).toContainText('Review one')
    await expect(page).toHaveURL(origin + canonical + 'pull/1')
    await page.goto(historical + 'pulls/1' + noise)
    const pr = page.locator('#pull-1[open]')
    await expect(pr).toContainText('Review one')
    await expect(page).toHaveURL(origin + canonical + 'pull/1')
    await page.reload()
    await expect(pr).toContainText('Review one')
    await page.goto(path + '/pulls?pull=1#pull-1')
    await expect(pr).toContainText('Review one')

    await expectItemShare('pull/1')
    const tabs = page.getByRole('navigation', { name: '儲存庫', exact: true })
    const tab = (name: string) => tabs.getByRole('link', { name, exact: true })
    for (const [name, section] of Object.entries({
      內容: '',
      議題: 'issues',
      合併請求: 'pulls',
      討論: 'discussions',
      自動化: 'actions',
      專案: 'projects',
      知識庫: 'wiki',
      洞察: 'pulse',
      安全: 'security',
      設定: 'settings',
    })) {
      await expect(tab(name)).toHaveAttribute(
        'href',
        section ? canonical + section : canonical.slice(0, -1),
      )
    }
    await tab('安全').click()
    const policy = page.getByRole('link', { name: '安全政策', exact: true })
    await expect(policy).toHaveAttribute('href', canonical + 'security?panel=policy')
    await page.goto(historical + 'security?panel=policy&next=ignored')
    await expect(page).toHaveURL(origin + canonical + 'security?panel=policy')
    await expect(policy).toHaveAttribute('aria-current', 'page')
    await tab('自動化').click()
    const attendance = page.getByRole('link', { name: '打卡紀錄', exact: true })
    await expect(attendance).toHaveAttribute('href', canonical + 'actions/activity')
    await attendance.click()
    await expect(page).toHaveURL(origin + canonical + 'actions/activity')
    await page.reload()
    await expect(attendance).toHaveAttribute('aria-current', 'page')
    const sessionSearch = '?session=' + 'ab'.repeat(32)
    await page.goto(historical + 'insights/activity' + sessionSearch + '&workflow=ignored')
    await expect(page).toHaveURL(origin + canonical + 'actions/activity' + sessionSearch)
    await expect(tab('自動化')).toHaveAttribute('aria-current', 'page')
    await tab('議題').click()
    await expect(page).toHaveURL(origin + canonical + 'issues')
    await expect(share).toHaveCount(0)
    await page
      .getByRole('navigation', { name: '議題檢視' })
      .getByRole('link', { name: '由我建立' })
      .click()
    await expect(page).toHaveURL(origin + canonical + 'issues?view=created')
    await page.reload()
    await expect(link).toHaveAttribute('href', canonical + 'issues/1')
    await tab('設定').click()
    const addressTab = page
      .getByRole('navigation', { name: '儲存庫設定' })
      .getByRole('link', { name: '地址', exact: true })
    await addressTab.click()
    await expect(page).toHaveURL(origin + canonical + 'settings?panel=address')
    await page.goBack()
    await expect(page).toHaveURL(origin + canonical + 'settings')
    await page.goto(historical + 'settings?panel=address&next=ignore#ignored')
    await expect(addressTab).toHaveAttribute('aria-current', 'page')
    await expect(page).toHaveURL(origin + canonical + 'settings?panel=address')
    await tab('內容').click()
    await expect(page).toHaveURL(origin + canonical.slice(0, -1))
    await page.getByRole('link', { name: '2 個分支', exact: true }).click()
    const branch = page.getByRole('combobox', { name: 'Branch', exact: true })
    await branch.selectOption('draft')
    await expect(page).toHaveURL(origin + canonical + 'branches?branch=draft')
    await page.reload()
    await expect(branch).toHaveValue('draft')
    await page.getByRole('link', { name: '2 筆提交', exact: true }).click()
    await expect(page).toHaveURL(origin + canonical + 'commits?branch=draft')
    await expect(branch).toHaveValue('draft')
    await tab('內容').click()
    await page
      .getByRole('navigation', { name: '儲存庫內容' })
      .getByRole('link', { name: '檔案', exact: true })
      .click()
    await expect(page).toHaveURL(origin + canonical + 'files?branch=draft')
    await page.getByRole('button', { name: '新增檔案', exact: true }).click()
    await page.getByLabel('檔案名稱').fill('公開版本')
    await page.getByLabel('上傳檔案').setInputFiles({
      name: 'proof.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('snapshot'),
    })
    await page.getByRole('button', { name: '建立檔案' }).click()
    const file = page.getByRole('link', { name: '公開版本', exact: true })
    await expect(file).toHaveAttribute('href', new RegExp('^' + canonical + 'files/[a-f0-9]{64}$'))
    await file.click()
    const download = page.getByRole('link', { name: '下載 proof.txt' })
    const revision = new URL((await download.getAttribute('href'))!, origin).searchParams.get(
      'revisionId',
    )
    expect(revision).toBeTruthy()
    await page.getByLabel('新版本檔案').setInputFiles({
      name: 'new.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('new'),
    })
    await page.getByRole('button', { name: '追加版本' }).click()
    await expect(page.getByText('版本 2', { exact: true })).toBeVisible()
    const pinned = page.url() + '#' + revision
    await page.getByRole('link', { name: '此版連結' }).last().click()
    await expect(page).toHaveURL(pinned)
    await expect(download).toBeVisible()
    await page.reload()
    await expect(download).toBeVisible()
    await expect(page).toHaveURL(pinned)
    for (const invalid of ['issues/01', 'files/1', 'unknown', 'issues/1/more']) {
      await page.goto(canonical + invalid)
      await expect(page.getByRole('heading', { name: '找不到頁面' })).toBeVisible()
    }
    const other = await browser.newContext({ baseURL })
    try {
      await scopeBrowserContext(other, origin, scope)
      const guest = await other.newPage()
      await openScopedPage(guest, origin + historical + 'issues/1', actorScope[1])
      await expect(guest.getByRole('heading', { name: '找不到頁面', exact: true })).toBeVisible()
      await expect(guest).toHaveURL(origin + historical + 'issues/1')
      await expect(guest.getByRole('link', { name: '透過 LINE 分享' })).toHaveCount(0)
      await expect(guest.getByText(/Issue one/)).toHaveCount(0)
    } finally {
      await other.close()
    }
  },
)

scopedTest(
  'Repository 改名為 teams 時頁籤重載不會切換到同名 Team',
  async ({ page, actorScope, baseURL }) => {
    test.slow()
    const origin = new URL(baseURL!).origin
    const actor = actorScope[0]
    await openScopedPage(page, origin, actor)
    const ownerId = 'organization:' + crypto.randomUUID()
    const username = 'org-' + crypto.randomUUID().replaceAll('-', '')
    const teamId = crypto.randomUUID()
    const post = async (path: string, data: object) => {
      const response = await page.request.post('/api/' + path, { headers: { origin }, data })
      expect(response.ok()).toBe(true)
      return response.json()
    }
    await post('account/manage-owners', {
      action: 'create',
      accountId: ownerId,
      name: 'URL lifecycle',
    })
    await post('account/manage-teams', {
      action: 'create',
      accountId: ownerId,
      expectedVersion: 1,
      teamId: ownerId + '/' + teamId,
      name: 'Issue triage',
    })
    const {
      repository: { id },
    } = await post('repository/', { ownerId, name: 'Source repository' })
    const results = await page.evaluate(
      async ({
        subject,
        ownerId: inputOwnerId,
        username: inputUsername,
        id: inputId,
        teamId: inputTeamId,
      }) => {
        const names = '/src/routes/functions/account/username/change-username.functions.ts'
        const slugs = '/src/routes/functions/account/slugs/slugs.functions.ts'
        const name = await import(names),
          slug = await import(slugs)
        const statuses = [
          (
            await name.run({
              data: {
                subject,
                target: { kind: 'Organization', id: inputOwnerId },
                username: inputUsername,
                expectedVersion: 0,
                requestId: crypto.randomUUID(),
              },
            })
          ).status,
        ]
        for (const [collection, target, value] of [
          ['Team', inputTeamId, 'issues'],
          ['Repository', inputId, 'former'],
          ['Repository', inputId, 'Teams'],
        ]) {
          const resource = { subject, ownerId: inputOwnerId, id: target, collection }
          const current = await slug.run({ data: { ...resource, action: 'read' } })
          statuses.push(
            (
              await slug.run({
                data: {
                  ...resource,
                  action: 'change',
                  slug: value,
                  generation: current.generation,
                  expectedVersion: current.version,
                  requestId: crypto.randomUUID(),
                },
              })
            ).status,
          )
        }
        return statuses
      },
      { subject: actor.accountId, ownerId, username, id, teamId },
    )
    expect(results).toEqual(Array(4).fill('ok'))
    await post('repositories/' + encodeURIComponent(ownerId) + '/' + id + '/issues/', {
      title: 'Unique issue',
      requestId: crypto.randomUUID(),
    })
    const root = '/' + username + '/teams'
    const team = page.getByRole('heading', { name: 'Issue triage', exact: true })
    const repo = page.getByRole('heading', { name: 'Source repository', exact: true })
    await page.goto(root + '/issues')
    await expect(team).toBeVisible()
    await page.goto(root)
    await expect(repo).toBeVisible()
    const tabs = page.getByRole('navigation', { name: '儲存庫', exact: true })
    await expect(tabs.getByRole('link', { name: '內容', exact: true })).toHaveAttribute(
      'href',
      root,
    )
    const issues = tabs.getByRole('link', { name: '議題', exact: true })
    const stable = '/repositories/' + encodeURIComponent(ownerId) + '/' + id + '/issues'
    await expect(issues).toHaveAttribute('href', stable)
    await issues.click()
    await expect(page.getByRole('navigation', { name: '議題檢視' })).toBeVisible()
    await page.reload()
    await expect(repo).toBeVisible()
    await expect(team).toHaveCount(0)
    await expect(page).toHaveURL(origin + stable)
    await page.goto('/' + username + '/former/issues?view=created&next=ignored#noise')
    await expect(page).toHaveURL(origin + stable + '?view=created')
    await page.reload()
    await expect(
      page.getByRole('navigation', { name: '議題檢視' }).getByRole('link', { name: '由我建立' }),
    ).toHaveAttribute('aria-current', 'page')
    await page.goto(root + '/issues/1')
    await expect(page.getByRole('heading', { name: /Unique issue/ })).toBeVisible()
    await expect(page).toHaveURL(origin + root + '/issues/1')
    await page.goBack()
    await expect(page).toHaveURL(origin + stable + '?view=created')
    await page.goto(root + '/issues')
    await expect(team).toBeVisible()
  },
)
