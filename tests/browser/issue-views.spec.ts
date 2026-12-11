import { expect } from '@playwright/test'
import { openScopedPage, readAccountId, scopedTest as test } from '../support/browser-firebase.ts'

test(
  'Issue 預設視圖以登入者與活動欄位篩選並保留在網址',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    test.setTimeout(60_000)
    const origin = new URL(baseURL!).origin
    await openScopedPage(page, origin, actorScope[0]!)
    const subject = await readAccountId(page.request, origin)
    const created = await page.request.post('/api/repository/', {
      headers: { origin },
      data: { ownerId: subject, name: 'issue-views-' + crypto.randomUUID() },
    })
    expect(created.ok()).toBe(true)
    const { repository } = await created.json()
    const issuesUrl =
      '/repositories/' + encodeURIComponent(subject) + '/' + repository.id + '/issues'
    await page.goto(issuesUrl)
    const nav = page.getByRole('navigation', { name: 'Issue views' })
    await expect(nav.getByRole('link')).toHaveText([
      'Issues',
      'Assigned to me',
      'Created by me',
      'Mentioned',
      'Recent activity',
    ])
    const list = page.getByRole('region', { name: 'Repository Issues' })
    for (const title of ['第一筆', '第二筆']) {
      await list.getByText('New issue', { exact: true }).click()
      await list.getByLabel('Issue 標題').fill(title)
      await list.getByRole('button', { name: '建立 Issue' }).click()
      await expect(list.getByRole('button', { name: new RegExp(title + ' · 開啟') })).toBeVisible()
    }
    await expect(list.locator('.issue-row-title')).toHaveText(['第一筆', '第二筆'])
    await list.getByRole('button', { name: '#1 第一筆 · 開啟' }).click()
    await list.getByRole('button', { name: '指派給我' }).click()
    await expect(list.getByRole('button', { name: '解除自己的指派' })).toBeVisible()
    await nav.getByRole('link', { name: 'Assigned to me' }).click()
    await expect(list.getByRole('button', { name: '#1 第一筆 · 開啟' })).toBeVisible()
    await expect(list.getByText('第二筆', { exact: false })).toHaveCount(0)
    await expect(nav.locator('a[aria-current="page"]')).toHaveText('Assigned to me')
    await nav.getByRole('link', { name: 'Created by me' }).click()
    await expect(list.getByRole('button', { name: '#2 第二筆 · 開啟' })).toBeVisible()
    await nav.getByRole('link', { name: 'Mentioned' }).click()
    await expect(list.getByText('沒有符合此條件的 Issue。')).toBeVisible()
    await page.goto(issuesUrl + '/1')
    await page.getByLabel('Issue 留言內容').fill('請確認 @{' + subject + '}')
    await page.getByRole('button', { name: '新增 Issue 留言' }).click()
    await expect(page.getByRole('region', { name: 'Issue 留言' })).toContainText('請確認')
    await page.goto(issuesUrl + '?view=mentioned')
    await expect(list.getByRole('button', { name: '#1 第一筆 · 開啟' })).toBeVisible()
    await nav.getByRole('link', { name: 'Recent activity' }).click()
    await expect(list.locator('.issue-row').first()).toContainText('第一筆')
    await list.getByRole('searchbox', { name: '搜尋 Issue' }).fill('#2')
    await list.getByRole('button', { name: '搜尋', exact: true }).click()
    await page.reload()
    await expect(list.getByRole('button', { name: '#2 第二筆 · 開啟' })).toBeVisible()
    await expect(list.getByText('第一筆', { exact: false })).toHaveCount(0)
    await page.setViewportSize({ width: 390, height: 844 })
    await list.getByRole('link', { name: '查看 #2' }).click()
    await expect(list.getByRole('heading', { name: /#2 第二筆/ })).toBeVisible()
    await page.goBack()
    await expect(list.getByRole('searchbox')).toHaveValue('#2')
    await expect(nav.locator('[aria-current=page]')).toHaveText('Recent activity')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

    // A large response exercises windowing independently of Firestore write throughput.
    await page.route(/\/api\/repositories\/[^/]+\/[^/]+\/issues(?:\/\d+)?\?/, (route) =>
      route.fulfill({
        json: {
          canManage: false,
          issues: Array.from({ length: 100 }, (_, index) => ({
            id: String(index + 1),
            number: index + 1,
            repositoryId: repository.id,
            title: '工作項目 ' + (index + 1),
            body: '明細',
            version: 1,
            closeReason: null,
            assigneeId: null,
          })),
        },
      }),
    )
    await page.goto(issuesUrl)
    await expect(list.getByRole('button', { name: '#1 工作項目 1 · 開啟' })).toBeVisible()
    expect(await list.locator('.issue-row').count()).toBeLessThan(100)
    await list
      .locator('.issue-row')
      .first()
      .locator('..')
      .locator('..')
      .evaluate((el) => (el.scrollTop = el.scrollHeight))
    await expect(
      list.getByRole('button', { name: '#100 工作項目 100 · 開啟', exact: true }),
    ).toBeVisible()
    await list.getByRole('button', { name: '顯示完整清單' }).click()
    await expect(list.locator('.issue-row')).toHaveCount(100)
  },
)
