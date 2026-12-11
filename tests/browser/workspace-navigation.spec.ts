import { expect, test, type Request } from '@playwright/test'
import { loginThroughWorkspace, readAccountId } from '../support/browser-firebase'

test('Mini App 各入口在手機與桌面共用內容起點', async ({ page, baseURL }) => {
  test.setTimeout(120_000)
  page.setDefaultTimeout(8000)
  await loginThroughWorkspace(page, baseURL!)
  const sidebar = page.getByRole('button', { name: '切換側欄' })
  const accountMenu = page.getByRole('button', { name: 'Account menu' })
  const drawer = page.getByRole('dialog', { name: 'Sidebar' })
  const content = page.locator('.mini-app-content')
  await expect(content.getByRole('heading', { name: '首頁', exact: true })).toBeVisible()
  const origin = new URL(page.url()).origin
  const ownerId = await readAccountId(page.request, origin)
  const project = '寬度驗收專案-' + crypto.randomUUID()
  const repository = 'layout-' + crypto.randomUUID()
  expect(
    (
      await page.request.post('/api/project/create-project', {
        headers: { origin },
        data: { title: project, requestId: crypto.randomUUID() },
      })
    ).ok(),
  ).toBe(true)
  expect(
    (
      await page.request.post('/api/repository/', {
        headers: { origin },
        data: { ownerId, name: repository },
      })
    ).ok(),
  ).toBe(true)
  const pages = [
    ['首頁', '首頁'],
    ['儀表板', '儀表板'],
    ['Explore', 'Explore'],
    ['Search', 'Search'],
    ['Notifications', 'Notifications'],
    ['定位', '定位'],
    ['辨識', '辨識合約文件'],
    ['模板', '工序模板'],
    ['氣象', '氣象'],
    ['測距', '測距'],
    [project, project],
    [repository, repository],
  ] as const

  async function verifyLayout(title: string) {
    const heading = content.getByRole('heading', { level: 1, name: title, exact: true })
    await expect(heading).toBeVisible()
    await expect(page.getByRole('main')).toHaveCount(1)
    const [frameX, headingX] = await heading.evaluate((element) => [
      element.closest('.mini-app-content')!.getBoundingClientRect().x,
      element.getBoundingClientRect().x,
    ])
    expect(headingX).toBe(frameX)
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
      .toBeLessThanOrEqual(0)
  }

  async function verifySubnav(
    pane = content.locator('.page-subnav:not([aria-label="Repository"])'),
  ) {
    await expect(pane).toBeVisible()
    // Route transitions can briefly hide the outgoing panel while the new tab is active.
    await expect(async () => {
      const [nav, panel] = await pane.evaluate((element) => {
        const sibling = element.nextElementSibling
        if (!sibling) throw new Error('The navigation panel has not mounted')
        return [element, sibling].map((node) => {
          const { x, y, bottom, width } = node.getBoundingClientRect()
          return { x, y, bottom, width }
        })
      })
      expect(nav.width).toBeGreaterThan(0)
      expect(panel.width).toBeGreaterThan(0)
      expect(panel.x).toBe(nav.x)
      expect(panel.y).toBeGreaterThanOrEqual(nav.bottom)
    }).toPass({ timeout: 5000 })
  }

  for (const width of [390, 768, 1440, 1920]) {
    await page.setViewportSize({ width, height: 850 })
    async function openSidebar() {
      if (width >= 768) return
      await expect(drawer).toBeHidden()
      await sidebar.click()
      await expect(drawer).toBeVisible()
    }
    for (const [link, title] of pages) {
      await openSidebar()
      const primary = page
        .getByRole('group', { name: 'Features' })
        .getByRole('link', { name: link, exact: true })
      await (
        ['首頁', '儀表板', 'Explore', 'Search', 'Notifications'].includes(link)
          ? primary
          : page.getByRole('link', { name: link, exact: true })
      ).click()
      await verifyLayout(title)
      if (['儀表板', 'Notifications'].includes(link)) await verifySubnav()
      if (link === repository && (width === 390 || width === 1440)) {
        const navigation = content.getByRole('navigation', { name: 'Repository', exact: true })
        for (const tab of [
          'Files',
          'Contracts',
          'Issues',
          'Discussions',
          'Actions',
          'Projects',
          'Wiki',
          'Insights',
          'Settings',
        ]) {
          const entry = navigation.getByRole('link', { name: tab, exact: true })
          await entry.click()
          await expect(entry).toHaveAttribute('aria-current', 'page')
          if (['Files', 'Contracts', 'Actions', 'Wiki'].includes(tab)) {
            await expect(
              content.locator('.page-subnav:not([aria-label="Repository"])'),
            ).toHaveCount(0)
            await verifySubnav(navigation)
          } else {
            await verifySubnav()
          }
          await verifyLayout(title)
        }
      }
      if (link === '模板') {
        await page.getByRole('button', { name: '新增模板' }).click()
        const name = page.getByLabel('模板名稱')
        await expect(name).toBeFocused()
        const [frame, field] = await Promise.all([content.boundingBox(), name.boundingBox()])
        expect(frame).not.toBeNull()
        expect(field).not.toBeNull()
        if (width >= 1440) expect(field!.x).toBeGreaterThan(frame!.x)
        else expect(field!.x).toBe(frame!.x)
        await page.getByRole('button', { name: '收合編輯器' }).click()
      }
    }
    for (const [item, title] of [
      ['Profile', 'Profile'],
      ['Repositories', 'Repositories'],
      ['Stars', 'Profile'],
      ['Gists', 'Gists'],
      ['Sponsors', 'Sponsors'],
      ['Settings', 'Profile'],
    ]) {
      await accountMenu.click()
      await page.getByRole('menuitem', { name: item, exact: true }).click()
      await verifyLayout(title)
    }
    if (width >= 768) {
      const desktopSidebar = page.locator('[data-slot="sidebar"]')
      await sidebar.click()
      await expect(desktopSidebar).toHaveAttribute('data-state', 'collapsed')
      await verifyLayout('Profile')
      await sidebar.click()
      await expect(desktopSidebar).toHaveAttribute('data-state', 'expanded')
    }
  }
})

test.describe('手機帳戶選單', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 850 } })

  test('支援觸控導覽及鍵盤關閉後還原焦點', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).tap()
    const accountMenu = page.getByRole('button', { name: 'Account menu' })
    await accountMenu.tap()
    const settings = page.getByRole('menuitem', { name: 'Settings', exact: true })
    await expect(settings).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(settings).toBeHidden()
    await expect(accountMenu).toBeFocused()
    await page.keyboard.press('Enter')
    await settings.tap()
    await expect(page.getByRole('dialog', { name: 'Sidebar' })).toBeHidden()
    await expect(page.getByRole('heading', { level: 1, name: 'Profile' })).toBeVisible()
    await expect(page).toHaveURL((url) => url.searchParams.get('tab') === 'settings')

    let attempts = 0
    await page.route('**/api/firebase-session', (route) => {
      if (route.request().method() === 'DELETE' && ++attempts === 1)
        return route.fulfill({ status: 503 })
      return route.fallback()
    })
    await accountMenu.tap()
    const signOut = page.getByRole('menuitem', { name: 'Sign out' })
    await signOut.tap()
    await expect(page.getByRole('menu').getByRole('alert')).toBeVisible()
    expect(attempts).toBe(1)
    const cleared = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/api/firebase-session' &&
        response.request().method() === 'DELETE' &&
        response.ok(),
    )
    await signOut.tap()
    await cleared
    await expect(accountMenu).toHaveCount(0)
  })
})

test('Explore 無搜尋欄，Search 使用單一入口並保留排序、篩選與已儲存搜尋', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(60_000)
  await loginThroughWorkspace(page, baseURL!)
  const features = page.getByLabel('Features', { exact: true })
  await expect(features.getByRole('link')).toHaveText([
    '首頁',
    '儀表板',
    'Explore',
    'Search',
    'Notifications',
    'Feed',
    'All issues',
    'All repositories',
    'All Projects',
    'All Discussions',
  ])

  const title = '! Explore-' + crypto.randomUUID()
  const later = title + ' Z'
  for (const name of [title, later]) {
    const created = await page.request.post('/api/project/create-project', {
      headers: { origin: new URL(page.url()).origin },
      data: { title: name, requestId: crypto.randomUUID() },
    })
    expect(created.ok()).toBe(true)
  }
  const ownerId = await readAccountId(page.request, baseURL!)
  const repositoryName = 'public-discovery-' + crypto.randomUUID()
  const repository = await page.request.post('/api/repository/', {
    headers: { origin: new URL(page.url()).origin },
    data: { ownerId, name: repositoryName },
  })
  expect(repository.ok()).toBe(true)
  const { id: repositoryId } = (await repository.json()).repository
  await page.goto('/repositories/' + encodeURIComponent(ownerId) + '/' + repositoryId + '/settings')
  const visibility = page.getByRole('switch', { name: '公開 Repository 摘要' })
  await visibility.click()
  await expect(visibility).toBeChecked()
  await features.getByRole('link', { name: 'Explore', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Explore', exact: true })).toBeVisible()
  await expect(page).toHaveURL(/\/explore(?:\?|$)/)
  const catalog = page.getByRole('region', { name: '公開程式庫' })
  await expect(catalog.getByRole('link', { name: repositoryName, exact: true })).toBeVisible()
  await expect(catalog.getByRole('link', { name: title, exact: true })).toHaveCount(0)
  await expect(page.getByRole('region', { name: '搜尋資源' })).toHaveCount(0)
  await page.keyboard.press('ControlOrMeta+K')
  await expect(page.getByRole('heading', { name: 'Search', exact: true })).toBeVisible()
  await expect(page).toHaveURL(/\/search(?:[?#]|$)/)
  const search = page.getByRole('region', { name: '搜尋資源' })
  const searchInput = search.getByLabel('帳戶、儲存庫或專案名稱')
  await page.keyboard.press('ControlOrMeta+K')
  await expect(searchInput).toBeFocused()
  await searchInput.fill(title)
  await expect(search.getByRole('list').getByRole('link')).toHaveText([title, later])
  await expect(searchInput).toBeFocused()
  await expect(page.getByRole('navigation', { name: '搜尋範圍' })).toHaveCount(0)
  await search.getByLabel('排序').selectOption('name-desc')
  await expect(search.getByRole('list').getByRole('link')).toHaveText([later, title])

  const tools = search.getByRole('button', { name: '更多搜尋工具' })
  await tools.click()
  await page.getByRole('menuitem', { name: '進階搜尋' }).click()
  const advanced = page.getByRole('dialog', { name: '進階搜尋' })
  await advanced.getByLabel('資源類型').selectOption('project')
  await advanced.getByRole('button', { name: '套用搜尋' }).click()
  await expect(page).toHaveURL(/kind=project/)
  await search.getByRole('button', { name: '儲存搜尋', exact: true }).click()
  const save = page.getByRole('dialog', { name: '儲存搜尋' })
  await expect(save.getByLabel('關鍵字')).toHaveValue(title)
  await save.getByLabel('名稱').fill('專案快速搜尋')
  await save.getByRole('button', { name: '建立已儲存搜尋' }).click()
  await expect(save).toHaveCount(0)

  await page.reload()
  await expect(searchInput).toHaveValue(title)
  await expect(search.getByLabel('排序')).toHaveValue('name-desc')
  await searchInput.fill('')
  await expect(search.getByRole('list')).toHaveCount(0)
  await search.getByLabel('排序').selectOption('best-match')
  await search.getByRole('button', { name: '專案 ×' }).click()
  await tools.click()
  await page.getByRole('menuitem', { name: '已儲存的搜尋' }).click()
  await page.getByRole('button', { name: /^專案快速搜尋 / }).click()
  await expect(searchInput).toHaveValue(title)
  await expect(page).toHaveURL(/kind=project/)
  await expect(search.getByLabel('排序')).toHaveValue('name-desc')
  await expect(search.getByRole('list').getByRole('link')).toHaveText([later, title])
  await tools.click()
  await page.getByRole('menuitem', { name: '已儲存的搜尋' }).click()
  const stored = page.getByRole('dialog', { name: '已儲存的搜尋' })
  await stored.getByRole('button', { name: '刪除 專案快速搜尋' }).click()
  await expect(stored.getByText('尚未儲存搜尋。')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(stored).toHaveCount(0)
  await search.getByRole('link', { name: title, exact: true }).click()
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  await page.goBack()

  await features.getByRole('link', { name: 'Notifications', exact: true }).click()
  await expect(page).toHaveURL(/\/notifications(?:\?|$)/)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Notifications', exact: true })).toBeVisible()

  await features.getByRole('link', { name: '儀表板', exact: true }).click()
  await expect(page.getByRole('heading', { name: '儀表板', exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: '指派給我' })).toBeVisible()
})

test('Issue 指派產生接收者通知，已讀狀態持久化並可開啟來源', async ({ page, baseURL }) => {
  test.setTimeout(90_000)
  const name = 'assignment-' + crypto.randomUUID(),
    title = '待處理-' + crypto.randomUUID()
  await loginThroughWorkspace(page, baseURL!)
  await page.getByRole('button', { name: '建立資源', exact: true }).click()
  await page.getByRole('menuitem', { name: '建立程式庫', exact: true }).click()
  const create = page.getByRole('dialog', { name: '建立程式庫' })
  await create.getByLabel('程式庫名稱').fill(name)
  await create.getByRole('button', { name: '建立程式庫', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible()
  await page.getByRole('button', { name: '關注 Issue 關閉活動' }).click()
  await expect(page.getByRole('button', { name: '取消關注' })).toBeVisible()
  await page.getByText('New issue', { exact: true }).click()
  await page.getByLabel('Issue 標題').fill(title)
  await page.getByRole('button', { name: '建立 Issue', exact: true }).click()
  await page.getByRole('button', { name: '#1 ' + title + ' · 開啟' }).click()
  await page.getByRole('button', { name: '指派給我' }).click()
  await expect(page.getByRole('button', { name: '解除自己的指派' })).toBeVisible()
  await page.goto('/?view=notifications#inbox')
  await expect(page).toHaveURL(
    (url) =>
      url.pathname === '/notifications' && url.hash === '#inbox' && !url.searchParams.has('view'),
  )
  const entry = page
    .getByRole('listitem')
    .filter({ has: page.getByRole('link', { name: '#1 ' + title, exact: true }) })
  const views = page.getByRole('navigation', { name: '通知檢視' })
  const states = page.getByRole('navigation', { name: '閱讀狀態' })
  await page.setViewportSize({ width: 390, height: 850 })
  const repositoryFilter = page.getByRole('button', { name: name + ' 1 則通知', exact: true })
  await expect(repositoryFilter).toBeVisible()
  await repositoryFilter.click()
  await expect(repositoryFilter).toHaveAttribute('aria-pressed', 'true')
  await page.getByLabel('Sort by').selectOption('oldest')
  await page.getByLabel('Group by').selectOption('repository')
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
  const search = page.getByRole('searchbox', { name: 'Search notifications' })
  await search.fill('沒有符合的通知')
  await search.press('Enter')
  await expect(entry).toHaveCount(0)
  await page.getByRole('button', { name: '清除搜尋' }).click()
  await expect(entry).toBeVisible()
  await page.getByRole('button', { name: 'Add new filter' }).click()
  const filter = page.getByRole('dialog', { name: 'Add new filter' })
  await filter.getByLabel('名稱').fill('我的指派')
  await filter.getByLabel('關鍵字').fill(title)
  await filter.getByRole('button', { name: '儲存篩選' }).click()
  await page.reload()
  await page.getByRole('button', { name: '我的指派', exact: true }).click()
  await expect(search).toHaveValue(title)
  await page.getByRole('button', { name: '清除搜尋' }).click()
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(0)
  await states.getByRole('link', { name: 'Unread', exact: true }).click()
  await expect(entry).toContainText(name)
  await entry.getByRole('checkbox').check()
  await page.getByRole('button', { name: '儲存（1）' }).click()
  await expect(entry.getByRole('button', { name: '已儲存' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await entry.getByRole('button', { name: '已讀' }).click()
  await expect(entry).toHaveCount(0)
  await states.getByRole('link', { name: 'All', exact: true }).click()
  await entry.getByRole('button', { name: '已完成' }).click()
  await expect(entry).toHaveCount(0)
  await views.getByRole('link', { name: 'Saved', exact: true }).click()
  await expect(entry).toBeVisible()
  await views.getByRole('link', { name: 'Done', exact: true }).click()
  await page.reload()
  await entry.getByRole('button', { name: '已完成' }).click()
  await expect(entry).toHaveCount(0)
  await views.getByRole('link', { name: /Inbox/ }).click()
  await expect(entry.getByRole('button', { name: '已讀' })).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(entry.getByRole('button', { name: '已讀' })).toHaveAttribute('aria-pressed', 'true')
  const manage = page.getByRole('button', { name: 'Manage notifications', exact: true })
  await manage.click()
  await page.getByRole('menuitem', { name: 'Watched repositories' }).click()
  const watching = page.getByRole('region', { name: 'Watched repositories' })
  await expect(watching.getByRole('link', { name, exact: true })).toBeVisible()
  await watching
    .getByRole('listitem')
    .filter({ hasText: name })
    .getByRole('button', { name: '取消關注' })
    .click()
  await expect(watching.getByRole('link', { name, exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Subscriptions', exact: true }).click()
  await expect(entry).toBeVisible()
  await entry.getByRole('button', { name: '取消訂閱', exact: true }).click()
  await expect(entry).toHaveCount(0)
  await manage.click()
  await page.getByRole('menuitem', { name: 'Notification settings' }).click()
  const settings = page.getByRole('region', { name: 'Notification settings' })
  await settings.getByLabel('Sort by').selectOption('oldest')
  await page.reload()
  await expect(settings.getByLabel('Sort by')).toHaveValue('oldest')
  await views.getByRole('link', { name: 'Inbox', exact: true }).click()
  await entry.getByRole('link', { name: '#1 ' + title, exact: true }).click()
  await expect(page.getByRole('heading', { name: '#1 ' + title + ' · 開啟' })).toBeVisible()
})

for (const width of [390, 1280]) {
  test('跨 Owner 開啟來源與 Tools 保留選定帳戶及團隊 ' + width, async ({ page, baseURL }) => {
    test.setTimeout(60_000)
    const duplicateKeys: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error' && message.text().includes('same key'))
        duplicateKeys.push(message.text())
    })
    await page.setViewportSize({ width, height: 850 })
    await loginThroughWorkspace(page, baseURL!)
    await expect(page.getByRole('heading', { name: '首頁', exact: true })).toBeVisible({
      timeout: 15_000,
    })
    const headers = { origin: new URL(baseURL!).origin }
    const owner = 'organization:' + crypto.randomUUID()
    const team = owner + '/' + crypto.randomUUID()
    const title = 'personal-' + crypto.randomUUID()
    async function post(path: string, data: object) {
      const result = await page.request.post('/api/' + path, { headers, data })
      expect(result.ok()).toBe(true)
    }
    await post('account/manage-owners', { action: 'create', accountId: owner, name: '導航組織' })
    await post('account/manage-teams', {
      action: 'create',
      accountId: owner,
      teamId: team,
      name: '導航團隊',
      expectedVersion: 1,
    })
    await post('project/create-project', { title, requestId: crypto.randomUUID() })
    await page.goto('/search?' + new URLSearchParams({ workspace: owner, team, term: title }))
    const hit = page.getByRole('region', { name: '搜尋資源' }).getByRole('link', { name: title })
    await hit.click()
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
    expect(decodeURIComponent(new URL(page.url()).pathname)).not.toContain(owner)
    async function selection() {
      await expect.poll(() => new URL(page.url()).searchParams.get('workspace')).toBe(owner)
      expect(new URL(page.url()).searchParams.get('team')).toBe(team)
    }
    await selection()
    await page
      .getByRole('navigation', { name: 'Project', exact: true })
      .getByRole('link', { name: '設定' })
      .click()
    await page.reload()
    await selection()
    async function openSidebar() {
      if (width < 768) await page.getByRole('button', { name: '切換側欄' }).click()
      await expect(
        page.getByRole('button', { name: '切換帳戶，導航組織 › 導航團隊' }),
      ).toBeVisible()
    }
    await openSidebar()
    if (width < 768) {
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog', { name: 'Sidebar' })).toBeHidden()
    }
    await page.getByRole('button', { name: 'Account menu' }).click()
    await page.getByRole('menuitem', { name: 'Profile' }).click()
    await expect(page.getByRole('navigation', { name: '個人資源' })).toBeVisible()
    await selection()
    await openSidebar()
    await page.getByRole('link', { name: '模板', exact: true }).click()
    const templateName = '交付流程-' + crypto.randomUUID()
    await page.getByRole('button', { name: '新增模板' }).click()
    await page.getByLabel('模板名稱').fill(templateName)
    await page.getByLabel('工序名稱').fill('安排出貨\n現場安裝')
    await page.getByRole('button', { name: '儲存模板' }).click()
    const savedTemplate = page.getByRole('button', { name: `${templateName} 2 道工序` })
    await expect(savedTemplate).toHaveAttribute('aria-expanded', 'false')
    await savedTemplate.click()
    await expect(page.getByRole('listitem').filter({ hasText: '安排出貨' })).toBeVisible()
    await expect(page.getByRole('listitem').filter({ hasText: '現場安裝' })).toBeVisible()
    await selection()
    await openSidebar()
    await page
      .getByRole('group', { name: 'Features' })
      .getByRole('link', { name: '首頁', exact: true })
      .click()
    await expect(page.getByRole('heading', { name: '首頁', exact: true })).toBeVisible()
    await selection()
    expect(duplicateKeys).toEqual([])
  })
}

test('跨頁共用外框在 Firebase 登出後清除個人資料', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  await page.getByRole('button', { name: 'Account menu' }).click()
  await page.getByRole('menuitem', { name: 'Profile' }).click()
  const profile = page.getByRole('region', { name: '個人資料' })
  await expect(profile).toBeVisible()
  await expect(page.getByRole('button', { name: '登出', exact: true })).toHaveCount(0)
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await page.getByRole('button', { name: '登出', exact: true }).click()
  await expect(page.getByRole('button', { name: '重新登入', exact: true })).toBeVisible()
  await expect(profile).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Account menu' })).toHaveCount(0)
})

test('Notifications 下方的全域入口可在桌面與手機開啟', async ({ page, baseURL }) => {
  test.setTimeout(90_000)
  await loginThroughWorkspace(page, baseURL!)
  const ownerId = await readAccountId(page.request, baseURL!)
  const name = 'browse-' + crypto.randomUUID()
  const headers = { origin: baseURL! }
  const repository = await page.request.post('/api/repository/', {
    headers,
    data: { ownerId, name },
  })
  expect(repository.ok()).toBe(true)
  const repositoryId = (await repository.json()).repository.id
  const root = '/api/repositories/' + encodeURIComponent(ownerId) + '/' + repositoryId
  const issueTitle = name + ' issue'
  const discussionTitle = name + ' discussion'
  const issue = await page.request.post(root + '/issues/', {
    headers,
    data: { title: issueTitle, requestId: crypto.randomUUID() },
  })
  expect(issue.ok()).toBe(true)
  const { number } = (await issue.json()).issue
  expect(
    (
      await page.request.patch(root + '/issues/' + number, {
        headers,
        data: { assigneeId: ownerId, expectedVersion: 1 },
      })
    ).ok(),
  ).toBe(true)
  const project = await page.request.post('/api/project/create-project', {
    headers,
    data: { title: name + ' project', requestId: crypto.randomUUID() },
  })
  expect(project.ok()).toBe(true)
  const discussion = await page.evaluate(
    async ({ subject, repositoryId, title }) => {
      const path = '/src/routes/functions/repository/discussion/manage-discussions.functions.ts'
      const { run } = await import(path)
      const categoryId = crypto.randomUUID()
      await run({
        data: {
          subject,
          repositoryId,
          action: 'create-category',
          id: categoryId,
          name: 'Test',
          format: 'open',
        },
      })
      return run({
        data: {
          subject,
          repositoryId,
          action: 'start',
          id: crypto.randomUUID(),
          categoryId,
          title,
          body: 'Body',
        },
      })
    },
    { subject: ownerId, repositoryId, title: discussionTitle },
  )
  expect(discussion.status).toBe('ok')
  await page.goto('/repositories/' + encodeURIComponent(ownerId) + '/' + repositoryId)
  await page.getByRole('button', { name: '關注 Issue 關閉活動' }).click()
  await expect(page.getByRole('button', { name: '取消關注' })).toBeVisible()
  const closed = await page.request.patch(root + '/issues/' + number, {
    headers,
    data: { state: 'closed', state_reason: 'completed', expectedVersion: 2 },
  })
  expect(closed.ok()).toBe(true)
  await page.goto('/feed?' + new URLSearchParams({ repo: repositoryId }))
  await expect(page.getByRole('link', { name: 'Issue #' + number, exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: issueTitle, exact: true })).toHaveCount(0)
  const content = page.locator('.mini-app-content')
  const entries = [
    ['Feed', 'feed'],
    ['All issues', 'issues'],
    ['All repositories', 'repositories'],
    ['All Projects', 'projects'],
    ['All Discussions', 'discussions'],
  ] as const
  const features = page.getByRole('group', { name: 'Features' })
  await expect(features.getByRole('link')).toHaveText([
    '首頁',
    '儀表板',
    'Explore',
    'Search',
    'Notifications',
    ...entries.map(([label]) => label),
  ])
  for (const [label, path] of entries) {
    await features.getByRole('link', { name: label, exact: true }).click()
    await expect(content.getByRole('heading', { level: 1, name: label })).toBeVisible()
    await expect(page).toHaveURL(
      new RegExp((path === 'feed' ? '/feed' : '/browse/' + path) + '(?:[?]|$)'),
    )
    await expect(features.getByRole('link', { name: label, exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    )
    if (path === 'issues' || path === 'discussions') {
      await content.getByRole('button', { name: '目前帳戶' }).click()
      const target = content.getByRole('link', {
        name: path === 'issues' ? issueTitle : discussionTitle,
        exact: true,
      })
      await expect(target).toHaveAttribute(
        'href',
        new RegExp('/' + path + '/(?:[1-9][0-9]*)(?:[?]|$)'),
      )
      await target.click()
      await expect(page).toHaveURL(new RegExp('/repositories/.+/' + path + '/[1-9][0-9]*'))
      await expect(
        content.getByRole('navigation', { name: 'Repository', exact: true }),
      ).toBeVisible()
    }
  }
  const dashboardStart = performance.now()
  await page.goto('/dashboard')
  await expect(content.getByRole('heading', { name: '儀表板', exact: true })).toBeVisible()
  const shellReady = performance.now()
  try {
    await expect(content.getByRole('region', { name: '未讀通知' })).toContainText('則未讀通知')
  } finally {
    await test.info().attach('dashboard-unread-timing', {
      body: JSON.stringify({
        shellMs: Math.round(shellReady - dashboardStart),
        unreadWaitMs: Math.round(performance.now() - shellReady),
      }),
      contentType: 'application/json',
    })
  }
  await content.getByRole('link', { name: '查看指派給我的 Issue' }).click()
  await content.getByRole('button', { name: '目前帳戶' }).click()
  await expect(content.getByLabel('狀態', { exact: true })).toHaveValue('open')
  await expect(content.getByRole('link', { name: issueTitle, exact: true })).toHaveCount(0)
  await content.getByLabel('狀態', { exact: true }).selectOption('closed')
  await expect(content.getByRole('link', { name: issueTitle, exact: true })).toBeVisible()
  const savedViews = page.getByRole('dialog', { name: '已儲存檢視' })
  await content.getByRole('button', { name: '已儲存檢視' }).click()
  await savedViews.getByLabel('檢視名稱').fill('我的工作')
  await savedViews.getByRole('button', { name: '儲存目前檢視' }).click()
  await expect(savedViews.getByRole('button', { name: '我的工作', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await content.getByRole('button', { name: '所有帳戶' }).click()
  await content.getByRole('button', { name: '已儲存檢視' }).click()
  await savedViews.getByRole('button', { name: '我的工作', exact: true }).click()
  await expect(content.getByRole('button', { name: '目前帳戶' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(content.getByRole('button', { name: '指派給我' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )

  await features.getByRole('link', { name: 'All Discussions', exact: true }).click()
  await expect(content.getByRole('heading', { level: 1, name: 'All Discussions' })).toBeVisible()
  await page.setViewportSize({ width: 390, height: 850 })
  await page.getByRole('button', { name: '切換側欄' }).click()
  const drawer = page.getByRole('dialog', { name: 'Sidebar' })
  await drawer.getByRole('link', { name: 'All repositories' }).click()
  await expect(drawer).toBeHidden()
  await content.getByRole('button', { name: '目前帳戶' }).click()
  await expect(content.getByRole('link', { name, exact: true })).toBeVisible()

  await page.getByRole('button', { name: '建立資源', exact: true }).click()
  await page.getByRole('menuitem', { name: '建立專案', exact: true }).click()
  const projectDialog = page.getByRole('dialog', { name: '建立專案' })
  const mobileProject = name + ' mobile project'
  await projectDialog.getByLabel('專案名稱').fill(mobileProject)
  await projectDialog.getByRole('button', { name: '建立專案', exact: true }).click()
  await expect(projectDialog).toBeHidden()
  await expect(content.getByRole('link', { name: mobileProject, exact: true })).toBeVisible()
})

test('Dashboard 與 Repository 可開啟既有待辦及日曆操作', async ({ page, baseURL }) => {
  await loginThroughWorkspace(page, baseURL!)
  const ownerId = await readAccountId(page.request, baseURL!)
  const repository = await page.request.post('/api/repository/', {
    headers: { origin: baseURL! },
    data: { ownerId, name: 'calendar-' + crypto.randomUUID() },
  })
  expect(repository.ok()).toBe(true)
  const { id } = (await repository.json()).repository

  await page.goto('/dashboard?' + new URLSearchParams({ workspace: ownerId }))
  const dashboard = page.getByRole('navigation', { name: '儀表板導覽' })
  await dashboard.getByRole('link', { name: '待辦', exact: true }).click()
  await expect(page.getByRole('heading', { name: '直接管理待辦' })).toBeVisible()
  await page.goBack()
  await dashboard.getByRole('link', { name: '日曆', exact: true }).click()
  await expect(page.getByRole('heading', { name: '直接管理日期行程' })).toBeVisible()

  await page.goto('/repositories/' + encodeURIComponent(ownerId) + '/' + id + '/files')
  await page
    .getByRole('navigation', { name: 'Repository', exact: true })
    .getByRole('link', { name: '日曆', exact: true })
    .click()
  await expect(page.getByLabel('業務儲存庫')).toHaveValue(id)
  await page.reload()
  await expect(page.getByLabel('業務儲存庫')).toHaveValue(id)
})

test('Dashboard 冷導航與暖返回都重新驗證未讀通知', async ({ page, baseURL }) => {
  test.setTimeout(90_000)
  await loginThroughWorkspace(page, baseURL!)
  const sidebar = page.getByRole('group', { name: 'Features' })
  const unread = page.getByRole('region', { name: '未讀通知' })
  async function measure(phase: string, navigate: () => Promise<unknown>) {
    let rpcCalls = 0
    const pending = (request: Request) => {
      if (request.headers()['x-tsr-serverfn'] && request.postData()?.includes('"unread"'))
        rpcCalls++
    }
    page.on('request', pending)
    const started = performance.now()
    let shell: number | undefined
    try {
      await navigate()
      // The Vite test server may compile the shell on first navigation.
      await expect(page.getByRole('heading', { name: '儀表板', exact: true })).toBeVisible({
        timeout: phase === 'cold' ? 20_000 : 5000,
      })
      shell = performance.now()
      await expect(unread).toContainText('則未讀通知')
      expect(rpcCalls).toBe(1)
    } finally {
      page.off('request', pending)
      await test.info().attach('dashboard-cache-' + phase, {
        body: JSON.stringify({
          rpcCalls,
          shellMs: shell === undefined ? null : Math.round(shell - started),
          unreadWaitMs: shell === undefined ? null : Math.round(performance.now() - shell),
        }),
        contentType: 'application/json',
      })
    }
  }
  await measure('cold', () => page.goto('/dashboard'))
  await sidebar.getByRole('link', { name: 'Explore', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Explore', exact: true })).toBeVisible()
  await expect(unread).toHaveCount(0)
  await measure('warm', () => sidebar.getByRole('link', { name: '儀表板' }).click())
})
