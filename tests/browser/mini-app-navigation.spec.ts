import { expect, test, type Request } from '@playwright/test'
import {
  loginThroughWorkspace,
  readAccountId,
  scopedTest,
  openScopedPage,
} from '../support/browser-firebase.ts'

scopedTest(
  '根入口保留舊連結、帳戶參數及片段，首頁與深層路由可直接重讀',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    await openScopedPage(page, baseURL!, actorScope[0]!)
    await expect(page).toHaveURL((url) => url.pathname === '/home')
    await expect(page.getByRole('navigation', { name: '所在位置' })).toHaveText('首頁')
    const accountId = actorScope[0]!.accountId
    await page.goto(
      '/?' +
        new URLSearchParams({ view: 'dashboard', workspace: accountId, from: 'line' }) +
        '#entry',
    )
    await expect(page).toHaveURL(
      (url) =>
        url.pathname === '/dashboard' &&
        url.searchParams.get('workspace') === accountId &&
        url.searchParams.get('from') === 'line' &&
        !url.searchParams.has('view') &&
        url.hash === '#entry',
    )
    await expect(page.getByRole('heading', { name: '儀表板', exact: true })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { name: '儀表板', exact: true })).toBeVisible()
    await page.goto('/home?workspace=123&team=broken&from=line#entry')
    await expect(page).toHaveURL(
      (url) =>
        url.pathname === '/home' &&
        !url.searchParams.has('workspace') &&
        !url.searchParams.has('team') &&
        url.searchParams.get('from') === 'line' &&
        url.hash === '#entry',
    )
    await expect(page.getByRole('heading', { name: '首頁', exact: true })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { name: '首頁', exact: true })).toBeVisible()
  },
)

scopedTest(
  'Mini App 各入口在手機與桌面共用內容起點',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    test.setTimeout(120_000)
    page.setDefaultTimeout(8000)
    await openScopedPage(page, baseURL!, actorScope[0]!)
    const sidebar = page.getByRole('button', { name: '切換側欄' })
    const accountMenu = page.getByRole('button', { name: '帳戶選單' })
    const drawer = page.getByRole('dialog', { name: '側欄' })
    const content = page.locator('.mini-app-content')
    await expect(content.getByRole('heading', { name: '首頁', exact: true })).toBeVisible()
    await expect(page).toHaveURL((url) => url.pathname === '/home')
    await expect(page.getByRole('navigation', { name: '所在位置' })).toHaveText('首頁')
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
      ['動態', '動態'],
      ['儀表板', '儀表板'],
      ['探索', '探索'],
      ['通知', '通知'],
      [project, project],
      [repository, repository],
    ] as const

    const tools = page.getByRole('group', { name: '工具', exact: true })
    const catalog = tools.getByRole('link', { name: '業務工具', exact: true })
    const catalogEntries = [
      ['裝置定位', '定位'],
      ['辨識', '辨識合約文件'],
      ['Issue 模板', '工序模板'],
      ['氣象', '氣象'],
      ['測距', '測距'],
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

    async function verifySubnav(pane = content.locator('.page-subnav:not([aria-label="儲存庫"])')) {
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
        if (link === '通知') {
          await page.getByRole('button', { name: '通知收件匣', exact: true }).click()
        } else {
          await openSidebar()
          const primary = page
            .getByRole('group', { name: '功能' })
            .getByRole('link', { name: link, exact: true })
          await (
            ['首頁', '動態', '儀表板', '探索'].includes(link)
              ? primary
              : page.getByRole('link', { name: link, exact: true })
          ).click()
        }
        await verifyLayout(title)
        if (link === '通知') await verifySubnav()
        if (link === repository && (width === 390 || width === 1440)) {
          const navigation = content.getByRole('navigation', { name: '儲存庫', exact: true })
          for (const tab of [
            '內容',
            '合約',
            '議題',
            '合併請求',
            '討論',
            '自動化',
            '專案',
            '知識庫',
            '洞察',
            '設定',
          ]) {
            const entry = navigation.getByRole('link', { name: tab, exact: true })
            await entry.click()
            await expect(entry).toHaveAttribute('aria-current', 'page')
            if (['合約', '知識庫', '合併請求'].includes(tab)) {
              await expect(content.locator('.page-subnav:not([aria-label="儲存庫"])')).toHaveCount(
                0,
              )
              await verifySubnav(navigation)
            } else {
              const subnavNames = {
                內容: '儲存庫內容',
                議題: '議題檢視',
                討論: '討論分類',
                自動化: '工作流程',
                專案: '儲存庫專案工具',
                洞察: '儲存庫洞察',
                設定: '儲存庫設定',
              } as const
              const name = subnavNames[tab as keyof typeof subnavNames]
              await verifySubnav(content.getByRole('navigation', { name, exact: true }))
            }
            await verifyLayout(title)
          }
        }
      }
      for (const [link, title] of catalogEntries) {
        await openSidebar()
        await expect(tools.getByRole('link')).toHaveText(['業務工具'])
        await catalog.click()
        await content.getByRole('link', { name: link, exact: true }).click()
        await verifyLayout(title)
        if (link === 'Issue 模板') {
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
        ['個人檔案', '個人檔案'],
        ['儲存庫', '儲存庫'],
        ['星標', '個人檔案'],
        ['程式碼片段', '程式碼片段'],
        ['贊助', '贊助'],
        ['設定', '個人檔案'],
      ]) {
        await accountMenu.click()
        await page.getByRole('menuitem', { name: item, exact: true }).click()
        await verifyLayout(title)
      }
      if (width >= 768) {
        const desktopSidebar = page.locator('[data-slot="sidebar"]')
        await sidebar.click()
        await expect(desktopSidebar).toHaveAttribute('data-state', 'collapsed')
        await verifyLayout('個人檔案')
        await sidebar.click()
        await expect(desktopSidebar).toHaveAttribute('data-state', 'expanded')
      }
    }
  },
)

test.describe('手機帳戶選單', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 850 } })

  test('支援觸控導覽及鍵盤關閉後還原焦點', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).tap()
    const accountMenu = page.getByRole('button', { name: '帳戶選單' })
    await accountMenu.tap()
    const settings = page.getByRole('menuitem', { name: '設定', exact: true })
    await expect(settings).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(settings).toBeHidden()
    await expect(accountMenu).toBeFocused()
    await page.keyboard.press('Enter')
    await settings.tap()
    await expect(page.getByRole('dialog', { name: '側欄' })).toBeHidden()
    await expect(page.getByRole('heading', { level: 1, name: '個人檔案' })).toBeVisible()
    await expect(page).toHaveURL((url) => url.searchParams.get('tab') === 'settings')

    let attempts = 0
    await page.route('**/api/firebase-session', (route) => {
      if (route.request().method() === 'DELETE' && ++attempts === 1)
        return route.fulfill({ status: 503 })
      return route.fallback()
    })
    await accountMenu.tap()
    const signOut = page.getByRole('menuitem', { name: '登出' })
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
  const features = page.getByLabel('功能', { exact: true })
  await expect(features.getByRole('link')).toHaveText([
    '首頁',
    '動態',
    '儀表板',
    '所有議題',
    '所有儲存庫',
    '所有專案',
    '所有討論',
    '探索',
    '積分',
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
  await features.getByRole('link', { name: '探索', exact: true }).click()
  await expect(page.getByRole('heading', { name: '探索', exact: true })).toBeVisible()
  await expect(
    page.locator('.mini-app-content').getByRole('navigation', { name: '資源檢視' }),
  ).toHaveCount(0)
  await expect(page).toHaveURL(/\/explore(?:\?|$)/)
  const catalog = page.getByRole('region', { name: '公開程式庫' })
  await expect(catalog.getByRole('link', { name: repositoryName, exact: true })).toBeVisible()
  await expect(catalog.getByRole('link', { name: title, exact: true })).toHaveCount(0)
  await expect(page.getByRole('region', { name: '搜尋資源' })).toHaveCount(0)
  const exploreUrl = page.url()
  const headerSearch = page.getByRole('button', { name: '搜尋', exact: true })
  await headerSearch.click()
  const quick = page.getByRole('dialog', { name: '搜尋', exact: true })
  const quickInput = quick.getByLabel('帳戶、儲存庫或專案名稱')
  await expect(quickInput).toBeFocused()
  await expect(page).toHaveURL(exploreUrl)
  await quickInput.fill(title)
  await expect(quick.getByRole('list').getByRole('link')).toHaveText([title, later])
  await expect(page).toHaveURL(exploreUrl)
  await page.keyboard.press('Escape')
  await expect(quick).toHaveCount(0)
  await expect(headerSearch).toBeFocused()
  await page.keyboard.press('ControlOrMeta+K')
  await expect(quickInput).toBeFocused()
  await quickInput.fill(title)
  await expect(
    quick.getByRole('list').getByRole('link', { name: title, exact: true }),
  ).toBeVisible()
  await quick.getByRole('link', { name: '進階搜尋' }).click()
  await expect(quick).toHaveCount(0)
  await expect(page.getByRole('heading', { name: '搜尋', exact: true })).toBeVisible()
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
  await page.goto('/home')
  await page.setViewportSize({ width: 390, height: 850 })
  await page.getByRole('button', { name: '搜尋', exact: true }).click()
  await expect(quickInput).toBeFocused()
  await quickInput.fill(title)
  await expect(page).toHaveURL(/\/home(?:[?#]|$)/)
  await quick.getByRole('link', { name: title, exact: true }).click()
  await expect(quick).toHaveCount(0)
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  await page.setViewportSize({ width: 1280, height: 850 })

  await page.getByRole('button', { name: '通知收件匣', exact: true }).click()
  await expect(page).toHaveURL(/\/notifications(?:\?|$)/)
  await page.reload()
  await expect(page.getByRole('heading', { name: '通知', exact: true })).toBeVisible()

  await features.getByRole('link', { name: '儀表板', exact: true }).click()
  await expect(page.getByRole('heading', { name: '儀表板', exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: '指派給我的未關閉 Issue' })).toBeVisible()
  await expect(page.getByRole('region', { name: '指派給我', exact: true })).toHaveCount(0)
  await page.goto('/home')
  await expect(page.getByRole('region', { name: '指派給我', exact: true })).toBeVisible()
})

scopedTest(
  'Issue 指派產生接收者通知，已讀狀態持久化並可開啟來源',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    test.setTimeout(90_000)
    const name = 'assignment-' + crypto.randomUUID(),
      title = '待處理-' + crypto.randomUUID()
    await openScopedPage(page, baseURL!, actorScope[0]!)
    await page.getByRole('button', { name: '建立資源', exact: true }).click()
    await page.getByRole('menuitem', { name: '建立程式庫', exact: true }).click()
    const create = page.getByRole('dialog', { name: '建立程式庫' })
    await create.getByLabel('程式庫名稱').fill(name)
    await create.getByRole('button', { name: '建立程式庫', exact: true }).click()
    await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible()
    await page.getByRole('button', { name: '關注', exact: true }).click()
    await page.getByRole('menuitemradio', { name: /All supported activity/ }).click()
    await expect(page.getByRole('button', { name: '關注中', exact: true })).toBeVisible()
    await expect(page.getByRole('menu')).toHaveCount(0)
    await page
      .getByRole('navigation', { name: '儲存庫', exact: true })
      .getByRole('link', { name: '議題', exact: true })
      .click()
    await page.getByText('New issue', { exact: true }).click()
    await page.getByLabel('Issue 標題').fill(title)
    await page.getByRole('button', { name: '建立 Issue', exact: true }).click()
    await page.getByRole('button', { name: '#1 ' + title + ' · 開啟' }).click()
    await page.getByRole('button', { name: '指派給我' }).click()
    await expect(page.getByRole('button', { name: '解除自己的指派' })).toBeVisible()
    await page.goto('/home')
    const assigned = page.getByRole('region', { name: '指派給我', exact: true })
    await expect(assigned.getByRole('link', { name: title, exact: true })).toBeVisible()
    await assigned.getByRole('link', { name: '查看全部', exact: true }).click()
    await expect(page).toHaveURL(
      (url) =>
        url.pathname === '/browse/issues' &&
        url.searchParams.get('assigned') === 'true' &&
        url.searchParams.get('state') === 'open',
    )
    await expect(page.getByRole('checkbox', { name: '指派給我' })).toBeChecked()
    await expect(
      page.locator('.mini-app-content').getByRole('link', { name: title, exact: true }),
    ).toBeVisible()
    await page.goto('/dashboard')
    await expect(
      page
        .getByRole('region', { name: '指派給我的未關閉 Issue', exact: true })
        .locator('p.tabular-nums'),
    ).toHaveText('1')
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
    const search = page.getByRole('searchbox', { name: '搜尋通知' })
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
    await views.getByRole('link', { name: '已儲存', exact: true }).click()
    await expect(entry).toBeVisible()
    await views.getByRole('link', { name: '已完成', exact: true }).click()
    await page.reload()
    await entry.getByRole('button', { name: '已完成' }).click()
    await expect(entry).toHaveCount(0)
    await views.getByRole('link', { name: '收件匣', exact: true }).click()
    await expect(entry.getByRole('button', { name: '已讀' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await page.reload()
    await expect(entry.getByRole('button', { name: '已讀' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    const manage = page.getByRole('button', { name: '管理通知', exact: true })
    await manage.click()
    await page.getByRole('menuitem', { name: '關注的儲存庫' }).click()
    const watching = page.getByRole('region', { name: '關注的儲存庫' })
    await expect(watching.getByRole('link', { name, exact: true })).toBeVisible()
    await watching
      .getByRole('listitem')
      .filter({ hasText: name })
      .getByRole('button', { name: '取消關注' })
      .click()
    await expect(watching.getByRole('link', { name, exact: true })).toHaveCount(0)
    await page.getByRole('button', { name: '訂閱', exact: true }).click()
    await expect(entry).toBeVisible()
    await entry.getByRole('button', { name: '取消訂閱', exact: true }).click()
    await expect(entry).toHaveCount(0)
    await manage.click()
    await page.getByRole('menuitem', { name: '通知設定' }).click()
    const settings = page.getByRole('region', { name: '通知設定' })
    await settings.getByLabel('Sort by').selectOption('oldest')
    await page.reload()
    await expect(settings.getByLabel('Sort by')).toHaveValue('oldest')
    await views.getByRole('link', { name: '收件匣', exact: true }).click()
    await entry.getByRole('link', { name: '#1 ' + title, exact: true }).click()
    await expect(page.getByRole('heading', { name: '#1 ' + title + ' · 開啟' })).toBeVisible()
  },
)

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
      .getByRole('navigation', { name: '專案', exact: true })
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
      await expect(page.getByRole('dialog', { name: '側欄' })).toBeHidden()
    }
    await page.getByRole('button', { name: '帳戶選單' }).click()
    await page.getByRole('menuitem', { name: '個人檔案' }).click()
    await expect(page.getByRole('navigation', { name: '個人資源' })).toBeVisible()
    await selection()
    await openSidebar()
    await page.getByRole('link', { name: '業務工具', exact: true }).click()
    await page.getByRole('link', { name: 'Issue 模板', exact: true }).click()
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
      .getByRole('group', { name: '功能' })
      .getByRole('link', { name: '首頁', exact: true })
      .click()
    await expect(page.getByRole('heading', { name: '首頁', exact: true })).toBeVisible()
    await selection()
    expect(duplicateKeys).toEqual([])
  })
}

scopedTest('跨頁共用外框在 Firebase 登出後清除個人資料', { tag: '@isolated' }, async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  await page.getByRole('button', { name: '帳戶選單' }).click()
  await page.getByRole('menuitem', { name: '個人檔案' }).click()
  const profile = page.getByRole('region', { name: '個人資料' })
  await expect(profile).toBeVisible()
  await expect(page.getByRole('button', { name: '登出', exact: true })).toHaveCount(0)
  await page.getByRole('link', { name: '設定', exact: true }).click()
  await page.getByRole('button', { name: '登出', exact: true }).click()
  await expect(page.getByRole('button', { name: '重新登入', exact: true })).toBeVisible()
  await expect(profile).toHaveCount(0)
  await expect(page.getByRole('button', { name: '帳戶選單' })).toHaveCount(0)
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
  const published = await page.request.post('/api/content/announcements', {
    headers,
    data: {
      action: 'publish',
      ownerId,
      repositoryId,
      id: crypto.randomUUID(),
      title: name + ' announcement',
      body: 'Feed announcement body',
    },
  })
  expect(published.ok()).toBe(true)
  const closed = await page.request.patch(root + '/issues/' + number, {
    headers,
    data: { state: 'closed', state_reason: 'completed', expectedVersion: 2 },
  })
  expect(closed.ok()).toBe(true)
  await page.goto('/feed?' + new URLSearchParams({ repo: repositoryId }))
  const announcement = page.getByRole('article').filter({ hasText: name + ' announcement' })
  await expect(announcement).toContainText('Feed announcement body')
  await expect(announcement.locator('time')).toHaveAttribute('datetime', /^\d{4}-/)
  await expect(page.getByRole('complementary', { name: '時間軸', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Issue #' + number, exact: true })).toHaveCount(0)
  const content = page.locator('.mini-app-content')
  const entries = [
    ['動態', 'feed'],
    ['所有議題', 'issues'],
    ['所有儲存庫', 'repositories'],
    ['所有專案', 'projects'],
    ['所有討論', 'discussions'],
  ] as const
  const features = page.getByRole('group', { name: '功能' })
  await expect(features.getByRole('link')).toHaveText([
    '首頁',
    '動態',
    '儀表板',
    ...entries.slice(1).map(([label]) => label),
    '探索',
    '積分',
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
    if (path !== 'feed') {
      for (const removed of ['所有帳戶', '目前帳戶', '指派給我', '已儲存檢視']) {
        await expect(content.getByRole('button', { name: removed, exact: true })).toHaveCount(0)
      }
    }
    if (path === 'issues' || path === 'discussions') {
      const target = content.getByRole('link', {
        name: path === 'issues' ? issueTitle : discussionTitle,
        exact: true,
      })
      const next = content.getByRole('button', { name: '下一頁', exact: true })
      for (let page = 0; page < 12; page++) {
        await expect(target.or(next).first()).toBeVisible()
        if (await target.isVisible()) break
        await next.click()
      }
      await expect(target).toHaveAttribute(
        'href',
        new RegExp('/' + path + '/(?:[1-9][0-9]*)(?:[?]|$)'),
      )
      await target.click()
      await expect(page).toHaveURL(new RegExp('/repositories/.+/' + path + '/[1-9][0-9]*'))
      await expect(content.getByRole('navigation', { name: '儲存庫', exact: true })).toBeVisible()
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
  await content
    .getByRole('region', { name: '指派給我的未關閉 Issue', exact: true })
    .getByRole('link', { name: '查看全部', exact: true })
    .click()
  await expect(page.getByRole('checkbox', { name: '指派給我' })).toBeChecked()
  await expect(content.getByRole('heading', { name: '所有議題', exact: true })).toBeVisible()

  await features.getByRole('link', { name: '所有討論', exact: true }).click()
  await expect(content.getByRole('heading', { level: 1, name: '所有討論' })).toBeVisible()
  await page.setViewportSize({ width: 390, height: 850 })
  await page.getByRole('button', { name: '切換側欄' }).click()
  const drawer = page.getByRole('dialog', { name: '側欄' })
  await drawer.getByRole('link', { name: '所有儲存庫' }).click()
  await expect(drawer).toBeHidden()
  const targetRepository = content.getByRole('link', { name, exact: true })
  const nextRepositories = content.getByRole('button', { name: '下一頁', exact: true })
  for (let page = 0; page < 12; page++) {
    await expect(targetRepository.or(nextRepositories).first()).toBeVisible()
    if (await targetRepository.isVisible()) break
    await nextRepositories.click()
  }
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

scopedTest(
  '業務工具集中導覽行程、待辦、提醒、公告，Finance 保留獨立頁面',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    test.setTimeout(90_000)
    await openScopedPage(page, baseURL!, actorScope[0]!)
    const features = page.getByRole('group', { name: '功能' })
    const entries = [
      ['帳表', '/tools/finance-ledger'],
      ['申請', '/tools/finance-applications'],
      ['審批', '/tools/finance-approvals'],
      ['對帳', '/tools/finance-reconciliation'],
      ['預算', '/tools/finance-budget'],
    ] as const
    const finance = features.getByRole('button', { name: '財務' })
    await expect(finance).toHaveAttribute('aria-expanded', 'false')
    await expect(features.getByRole('link', { name: '核銷' })).toBeHidden()
    await expect(features.getByRole('link', { name: '申請' })).toBeHidden()
    const catalog = page
      .locator('a[href]')
      .and(page.getByRole('link', { name: '業務工具', exact: true }))
    await expect(features.getByRole('link', { name: /^(行程|待辦|提醒|公告)$/ })).toHaveCount(0)
    const tools = [
      ['開啟行事曆', '/tools/calendar'],
      ['開啟待辦頁', '/tools/tasks'],
      ['開啟提醒頁', '/reminders'],
      ['開啟公告頁', '/tools/announcements'],
    ] as const
    for (const [name, path] of tools) {
      await catalog.click()
      await expect(catalog).toHaveAttribute('aria-current', 'page')
      await page.getByRole('link', { name, exact: true }).click()
      await expect(page).toHaveURL((url) => url.pathname === path)
      await expect(catalog.and(page.locator('[data-active]'))).toHaveCount(1)
      await expect(features.locator('a[data-active]')).toHaveCount(0)
      await page.reload()
      await expect(catalog.and(page.locator('[data-active]'))).toHaveCount(1)
      await page.goBack()
      await expect(page).toHaveURL((url) => url.pathname === '/tools')
    }
    for (const [name, path] of entries) {
      const link = features.getByRole('link', { name, exact: true })
      if (name === '帳表') {
        await finance.click()
        await expect(
          features.getByRole('link', { name: /^(帳表|申請|審批|對帳|預算)$/ }),
        ).toHaveText(['帳表', '申請', '審批', '對帳', '預算'])
        await finance.click()
        await expect(link).toBeHidden()
        await finance.click()
      }
      await link.click()
      await expect(page).toHaveURL((url) => url.pathname === path)
      await expect(features.locator('a[data-active]')).toHaveText(name)
      await expect(link).toHaveAttribute('aria-current', 'page')
      await expect(catalog).not.toHaveAttribute('aria-current', 'page')
      await expect(catalog.and(page.locator('[data-active]'))).toHaveCount(0)
      // Each Finance destination has a distinct heading and survives reload.
      if (path.startsWith('/tools/finance-')) {
        await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible()
        await page.reload()
        await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible()
        await expect(link).toHaveAttribute('aria-current', 'page')
        await expect(features.getByRole('link', { name: /^(核銷|報帳)$/ })).toHaveCount(0)
      }
    }
  },
)

scopedTest(
  '手機側欄集中業務工具並保留 Finance 選中狀態',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    test.setTimeout(60_000)
    await page.setViewportSize({ width: 390, height: 850 })
    await openScopedPage(page, baseURL!, actorScope[0]!)
    const toggle = page.getByRole('button', { name: '切換側欄' })
    const sidebar = page.getByRole('dialog', { name: '側欄' })
    const features = sidebar.getByRole('group', { name: '功能' })
    await toggle.click()
    await expect(features.getByRole('link', { name: /^(行程|待辦|提醒|公告)$/ })).toHaveCount(0)
    const catalog = sidebar.getByRole('link', { name: '業務工具', exact: true })
    await catalog.click()
    await expect(sidebar).toHaveCount(0)
    await page.getByRole('link', { name: '開啟提醒頁', exact: true }).click()
    await expect(page).toHaveURL((url) => url.pathname === '/reminders')
    await toggle.click()
    await expect(catalog.and(sidebar.locator('[data-active]'))).toHaveCount(1)
    await features.getByRole('button', { name: '財務' }).click()
    await features.getByRole('link', { name: '申請' }).click()
    await expect(sidebar).toHaveCount(0)
    await expect(page.getByRole('region', { name: '個人申請' })).toBeVisible()
    await toggle.click()
    await expect(features.getByRole('link', { name: '申請' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await expect(features.locator('a[data-active]')).toHaveText('申請')
  },
)

scopedTest(
  '個人行程可從業務工具 建立、修改、取消並重新讀取',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    test.setTimeout(90_000)
    await openScopedPage(page, baseURL!, actorScope[0]!)
    await page.getByRole('link', { name: '業務工具', exact: true }).click()
    await page.getByRole('link', { name: '開啟行事曆', exact: true }).click()
    const appointments = page.getByRole('region', { name: '個人行程' })
    const title = '個人行程 ' + crypto.randomUUID()
    await appointments.getByRole('button', { name: '安排正式行程' }).click()
    await appointments.getByLabel('行程標題').fill(title)
    await appointments.getByLabel('開始（UTC）').fill('2027-01-01T23:30:00Z')
    await appointments.getByLabel('結束（UTC）').fill('2027-01-02T00:30:00Z')
    await appointments.getByRole('button', { name: '儲存正式行程' }).click()
    await expect(appointments.getByRole('button', { name: title, exact: true })).toBeVisible()
    await appointments.getByRole('button', { name: '修改行程' }).click()
    await appointments.getByLabel('行程標題').fill(title + ' 修改')
    await appointments.getByRole('button', { name: '儲存正式行程' }).click()
    await expect(
      appointments.getByRole('button', { name: title + ' 修改', exact: true }),
    ).toBeVisible()
    await page.goto('/home')
    const upcoming = page.getByRole('region', { name: '即將到來的個人行程' })
    await expect(upcoming.getByText(title + ' 修改', { exact: true })).toBeVisible()
    await upcoming.getByRole('link', { name: '查看全部', exact: true }).click()
    await appointments.getByRole('button', { name: title + ' 修改', exact: true }).click()
    await appointments.getByRole('button', { name: '取消正式行程' }).click()
    const cancelled = appointments.getByRole('button', { name: title + ' 修改（已取消）' })
    await expect(cancelled).toBeVisible()
    await page.goto('/home')
    await expect(upcoming.getByText('目前沒有即將到來的個人行程。')).toBeVisible()
    await upcoming.getByRole('link', { name: '查看全部', exact: true }).click()
    await expect(cancelled).toBeVisible()
    await page.reload()
    await cancelled.click()
    await expect(appointments.getByRole('definition').filter({ hasText: /^已取消$/ })).toBeVisible()
  },
)

scopedTest(
  '個人待辦可從業務工具 完成完整狀態循環',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    test.setTimeout(90_000)
    await openScopedPage(page, baseURL!, actorScope[0]!)
    await page.getByRole('link', { name: '業務工具', exact: true }).click()
    await page.getByRole('link', { name: '開啟待辦頁', exact: true }).click()
    const tasks = page.getByRole('region', { name: '個人待辦' })
    const title = '個人待辦 ' + crypto.randomUUID()
    await tasks.getByRole('button', { name: '建立待辦' }).click()
    await tasks.getByLabel('名稱', { exact: true }).fill(title)
    await tasks.getByRole('button', { name: '建立', exact: true }).click()
    const row = tasks.getByRole('listitem').filter({ hasText: title })
    await row.getByRole('button', { name: '編輯' }).click()
    await tasks.getByLabel('名稱', { exact: true }).fill(title + ' 修改')
    await tasks.getByRole('button', { name: '儲存修改', exact: true }).click()
    await expect(row).toContainText(title + ' 修改')
    await page.goto('/home')
    const preview = page.getByRole('region', { name: '個人待辦', exact: true })
    await expect(preview.getByText(title + ' 修改', { exact: true })).toBeVisible()
    await preview.getByRole('link', { name: '查看全部', exact: true }).click()
    await row.getByRole('button', { name: '完成', exact: true }).click()
    await expect(row.getByText('已完成', { exact: true })).toBeVisible()
    await page.goto('/home')
    await expect(preview.getByText('目前沒有未完成的個人待辦。')).toBeVisible()
    await preview.getByRole('link', { name: '查看全部', exact: true }).click()
    await row.getByRole('button', { name: '重新開啟' }).click()
    await expect(row.getByRole('button', { name: '完成', exact: true })).toBeVisible()
    await row.getByRole('button', { name: '刪除' }).click()
    await expect(row).toHaveCount(0)
    await page.reload()
    await expect(tasks.getByRole('button', { name: '建立待辦' })).toBeVisible()
    await expect(row).toHaveCount(0)
  },
)

scopedTest(
  '個人公告可從業務工具 收件、查閱及標為已讀',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    test.setTimeout(90_000)
    await openScopedPage(page, baseURL!, actorScope[0]!)
    const ownerId = await readAccountId(page.request, baseURL!)
    const headers = { origin: baseURL! }
    const repository = await page.request.post('/api/repository/', {
      headers,
      data: { ownerId, name: 'announcement-' + crypto.randomUUID() },
    })
    expect(repository.ok()).toBe(true)
    const { id: repositoryId } = (await repository.json()).repository
    const title = '個人公告 ' + crypto.randomUUID()
    const published = await page.request.post('/api/content/announcements', {
      headers,
      data: {
        action: 'publish',
        id: crypto.randomUUID(),
        ownerId,
        repositoryId,
        title,
        body: '公告正文',
      },
    })
    expect(published.ok()).toBe(true)
    await page.getByRole('link', { name: '業務工具', exact: true }).click()
    await page.getByRole('link', { name: '開啟公告頁', exact: true }).click()
    const inbox = page.getByRole('region', { name: '個人公告' })
    const row = inbox.getByRole('listitem').filter({ hasText: title })
    await row.getByText(title + ' · 未讀', { exact: true }).click()
    await expect(row.getByText('公告正文')).toBeVisible()
    await row.getByRole('button', { name: '標為已讀' }).click()
    await expect(row.getByText(title + ' · 已讀', { exact: true })).toBeVisible()
    await page.reload()
    await expect(row.getByText(title + ' · 已讀', { exact: true })).toBeVisible()
  },
)

scopedTest(
  '個人申請可從 Features 選承擔方並申報固定收據',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    test.setTimeout(90_000)
    await openScopedPage(page, baseURL!, actorScope[0]!)
    const payerId = 'organization:' + crypto.randomUUID()
    const created = await page.request.post('/api/account/manage-owners', {
      headers: { origin: baseURL! },
      data: { action: 'create', accountId: payerId, name: '測試費用承擔方' },
    })
    expect(created.ok()).toBe(true)
    await page.getByRole('group', { name: '功能' }).getByRole('button', { name: '財務' }).click()
    await page.getByRole('group', { name: '功能' }).getByRole('link', { name: '申請' }).click()
    const expenses = page.getByRole('region', { name: '個人申請' })
    const title = '個人核銷 ' + crypto.randomUUID()
    await expenses.getByRole('button', { name: '新增申請草稿' }).click()
    await expenses.getByLabel('費用說明').fill(title)
    await expenses.getByLabel('金額', { exact: true }).fill('42.25')
    await expenses.getByRole('button', { name: '儲存草稿' }).click()
    await expenses.getByLabel(/憑證（/).setInputFiles({
      name: 'receipt.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n%%EOF'),
    })
    await expenses.getByRole('button', { name: '附上憑證' }).click()
    await expect(expenses.getByText('已附憑證：receipt.pdf')).toBeVisible()
    await expenses.getByLabel('費用承擔方').selectOption(payerId)
    await expenses.getByRole('button', { name: '送出申請' }).click()
    await expect(expenses.getByText('操作已完成', { exact: true })).toBeVisible()
    await expect(expenses.getByRole('button', { name: '送出申請' })).toHaveCount(0)
    await page.getByRole('group', { name: '功能' }).getByRole('link', { name: '對帳' }).click()
    const claim = page
      .getByRole('region', { name: '個人申請進度' })
      .getByRole('listitem')
      .filter({ hasText: title })
    await expect(claim).toContainText('待審批')
    await page.reload()
    await expect(claim).toContainText('測試費用承擔方')
    await expect(claim).toContainText('待審批')
  },
)

scopedTest(
  '儀表板無重複導覽，Repository 無日曆分頁且日曆深連結保留來源範圍',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    await openScopedPage(page, baseURL!, actorScope[0]!)
    const ownerId = await readAccountId(page.request, baseURL!)
    const repository = await page.request.post('/api/repository/', {
      headers: { origin: baseURL! },
      data: { ownerId, name: 'calendar-' + crypto.randomUUID() },
    })
    expect(repository.ok()).toBe(true)
    const { id } = (await repository.json()).repository

    await page.goto('/dashboard?' + new URLSearchParams({ workspace: ownerId }))
    const content = page.locator('.mini-app-content')
    await expect(content.getByRole('heading', { level: 1, name: '儀表板' })).toBeVisible()
    await expect(content.getByRole('navigation', { name: '儀表板導覽' })).toHaveCount(0)
    for (const label of ['帳戶設定', '待辦', '日曆']) {
      await expect(content.getByRole('link', { name: label, exact: true })).toHaveCount(0)
    }

    await page.goto('/repositories/' + encodeURIComponent(ownerId) + '/' + id + '/content/files')
    const tabs = page.getByRole('navigation', { name: '儲存庫', exact: true })
    await expect(tabs.getByRole('link', { name: '設定', exact: true })).toBeVisible()
    await expect(tabs.getByRole('link', { name: '日曆', exact: true })).toHaveCount(0)
    await page.goto(
      '/tools/calendar?' + new URLSearchParams({ workspace: ownerId, repository: id }),
    )
    await expect(page.getByLabel('業務儲存庫')).toHaveValue(id)
    await page.reload()
    await expect(page.getByLabel('業務儲存庫')).toHaveValue(id)
  },
)

scopedTest(
  'Dashboard 冷導航與暖返回都重新驗證未讀通知',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    test.setTimeout(90_000)
    await openScopedPage(page, baseURL!, actorScope[0]!)
    const sidebar = page.getByRole('group', { name: '功能' })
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
    await sidebar.getByRole('link', { name: '探索', exact: true }).click()
    await expect(page.getByRole('heading', { name: '探索', exact: true })).toBeVisible()
    await expect(unread).toHaveCount(0)
    await measure('warm', () => sidebar.getByRole('link', { name: '儀表板' }).click())
  },
)

scopedTest(
  'Home 與 Feed 共用響應式時間軸，Dashboard 只呈現現況指標',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    test.setTimeout(90_000)
    await openScopedPage(page, baseURL!, actorScope[0]!)
    const timeline = page.getByRole('complementary', { name: '時間軸', exact: true })
    for (const [path, title] of [
      ['/home', '首頁'],
      ['/feed', '動態'],
    ] as const) {
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.goto(path)
      const heading = page.getByRole('heading', { name: title, exact: true, level: 1 })
      await expect(timeline.getByRole('heading', { name: '時間軸' })).toBeVisible()
      await expect
        .poll(async () => (await timeline.boundingBox())!.x > (await heading.boundingBox())!.x)
        .toBe(true)
      await page.setViewportSize({ width: 390, height: 844 })
      await expect
        .poll(async () => (await timeline.boundingBox())!.y > (await heading.boundingBox())!.y)
        .toBe(true)
      await expect
        .poll(() =>
          page.locator('.mini-app-content').evaluate((el) => el.scrollWidth - el.clientWidth),
        )
        .toBeLessThanOrEqual(1)
    }
    const ownerId = 'organization:' + crypto.randomUUID()
    const origin = new URL(page.url()).origin
    for (const [endpoint, data] of [
      ['account/manage-owners', { action: 'create', accountId: ownerId, name: 'Dashboard 統計' }],
      ['repository/', { ownerId, name: '統計用庫' }],
      [
        'project/create-project',
        { organizationId: ownerId, title: '統計用專案', requestId: crypto.randomUUID() },
      ],
    ] as const) {
      expect(
        (await page.request.post('/api/' + endpoint, { headers: { origin }, data })).ok(),
      ).toBe(true)
    }
    await page.goto('/dashboard?' + new URLSearchParams({ workspace: ownerId }))
    const insights = page.getByRole('region', { name: 'Organization Insights' })
    await expect(insights.locator('dd')).toHaveText(['1', '1'])
    await expect(timeline).toHaveCount(0)
    await expect(page.getByRole('region', { name: '個人待辦', exact: true })).toHaveCount(0)
    await page.goto('/dashboard?' + new URLSearchParams({ workspace: actorScope[0]!.accountId }))
    await expect(page.getByRole('heading', { name: '儀表板', exact: true })).toBeVisible()
    await expect(insights).toHaveCount(0)
  },
)
