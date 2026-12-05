import { expect, test } from '@playwright/test'

test('Explore 和 Notifications 位於儀表板下方且可重新載入', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  const features = page.getByLabel('Features', { exact: true })
  await expect(features.getByRole('link')).toHaveText([
    '首頁',
    '儀表板',
    'Explore',
    'Notifications',
  ])

  const title = 'Explore-' + crypto.randomUUID()
  const created = await page.request.post('/api/project/create-project', {
    headers: { origin: new URL(page.url()).origin },
    data: { title, requestId: crypto.randomUUID() },
  })
  expect(created.ok()).toBe(true)
  await features.getByRole('link', { name: 'Explore', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Explore', exact: true })).toBeVisible()
  await expect(page).toHaveURL(/view=explore/)
  const search = page.getByRole('region', { name: '搜尋資源' })
  await search.getByLabel('帳戶、儲存庫或專案名稱').fill(title)
  await search.getByLabel('僅搜尋目前工作區').check()
  await search.getByRole('button', { name: '搜尋', exact: true }).click()
  await expect(search.getByRole('link', { name: title })).toBeVisible()
  await page.reload()
  await search.getByRole('link', { name: title }).click()
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  await page.goBack()

  await features.getByRole('link', { name: 'Notifications', exact: true }).click()
  await expect(page).toHaveURL(/view=notifications/)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Notifications', exact: true })).toBeVisible()

  await features.getByRole('link', { name: '儀表板', exact: true }).click()
  await expect(page.getByRole('heading', { name: '儀表板', exact: true })).toBeVisible()
  await expect(page.getByText('登入帳戶', { exact: true })).toBeVisible()
})

test('Issue 指派產生接收者通知，已讀狀態持久化並可開啟來源', async ({ page }) => {
  const name = 'assignment-' + crypto.randomUUID(),
    title = '待處理-' + crypto.randomUUID()
  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  await page.getByRole('button', { name: '建立 Repository', exact: true }).click()
  await page.getByLabel('程式庫名稱').fill(name)
  await page.getByRole('button', { name: '建立', exact: true }).click()
  await page.getByRole('link', { name, exact: true }).click()
  await page.getByText('New issue', { exact: true }).click()
  await page.getByLabel('Issue 標題').fill(title)
  await page.getByRole('button', { name: '建立 Issue', exact: true }).click()
  await page.getByRole('button', { name: '#1 ' + title + ' · 開啟' }).click()
  await page.getByRole('button', { name: '指派給我' }).click()
  await expect(page.getByRole('button', { name: '解除自己的指派' })).toBeVisible()
  await page.goto('/?view=notifications')
  const entry = page
    .getByRole('listitem')
    .filter({ has: page.getByRole('link', { name: '#1 ' + title, exact: true }) })
  await entry.getByRole('button', { name: '已讀' }).click()
  await expect(entry.getByRole('button', { name: '已讀' })).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(entry.getByRole('button', { name: '已讀' })).toHaveAttribute('aria-pressed', 'true')
  await entry.getByRole('link', { name: '#1 ' + title, exact: true }).click()
  await expect(page.getByRole('heading', { name: '#1 ' + title + ' · 開啟' })).toBeVisible()
})

for (const width of [390, 1280]) {
  test('跨 Owner 開啟來源與 Tools 保留工作區及團隊 ' + width, async ({ page, baseURL }) => {
    const duplicateKeys: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error' && message.text().includes('same key'))
        duplicateKeys.push(message.text())
    })
    await page.setViewportSize({ width, height: 850 })
    await page.goto('/')
    await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
    await expect(page.getByRole('heading', { name: '首頁', exact: true })).toBeVisible()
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
    await page.goto(
      '/?' + new URLSearchParams({ workspace: owner, team, view: 'explore', term: title }),
    )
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
    await page.getByRole('button', { name: 'Account menu' }).click()
    await page.getByRole('menuitem', { name: 'Your profile' }).click()
    await page.getByRole('link', { name: '我的公開個人檔案' }).click()
    await selection()
    await openSidebar()
    await page.getByRole('link', { name: '模板', exact: true }).click()
    const templateName = '交付流程-' + crypto.randomUUID()
    await page.getByLabel('模板名稱').fill(templateName)
    await page.getByLabel('Issue 標題', { exact: false }).fill('安排出貨\n現場安裝')
    await page.getByRole('button', { name: '儲存模板' }).click()
    await expect(page.getByRole('article').filter({ has: page.getByRole('heading', { name: templateName }) }).getByRole('listitem')).toHaveText(['安排出貨', '現場安裝'])
    await selection()
    await page.getByRole('link', { name: '返回工作區' }).click()
    await expect(page.getByRole('heading', { name: '首頁', exact: true })).toBeVisible()
    await selection()
    expect(duplicateKeys).toEqual([])
  })
}

test('跨頁共用外框在 Firebase 登出後清除個人資料', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  await page.getByRole('button', { name: 'Account menu' }).click()
  await page.getByRole('menuitem', { name: 'Your profile' }).click()
  const profile = page.getByRole('region', { name: '個人資料' })
  await expect(profile).toBeVisible()
  await expect(page.getByRole('button', { name: '登出', exact: true })).toHaveCount(0)
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await page.getByRole('button', { name: '登出', exact: true }).click()
  await expect(page.getByRole('button', { name: '重新登入', exact: true })).toBeVisible()
  await expect(profile).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Account menu' })).toHaveCount(0)
})
