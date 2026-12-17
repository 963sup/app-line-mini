import { expect } from '@playwright/test'
import {
  openScopedPage,
  scopeBrowserContext,
  scopedTest as test,
} from '../support/browser-firebase.ts'

test('interface language persists across reload without changing the resource route', async ({
  page,
  baseURL,
  actorScope,
  scope,
  browser,
}) => {
  const origin = new URL(baseURL!).origin
  await openScopedPage(page, origin, actorScope[0])
  await page.setViewportSize({ width: 1280, height: 850 })
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW')
  const zhFeatures = page.getByRole('group', { name: '功能' })
  await expect(zhFeatures.getByRole('link')).toHaveText([
    '首頁',
    '所有議題',
    '所有儲存庫',
    '所有專案',
    '所有討論',
    '儀表板',
    '探索',
    '動態',
  ])
  await zhFeatures.getByRole('button', { name: '財務', exact: true }).click()
  await expect(zhFeatures.locator('[data-sidebar="menu-sub-button"]')).toHaveText([
    '所有議題',
    '所有儲存庫',
    '所有專案',
    '所有討論',
    '探索',
    '動態',
    '帳表',
    '申請',
    '審批',
    '對帳',
    '預算',
  ])
  await zhFeatures.getByRole('button', { name: '財務', exact: true }).click()
  await expect(page.getByRole('group', { name: '工具', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: '搜尋' })).toBeVisible()
  await expect(page.getByRole('button', { name: '通知收件匣' })).toBeVisible()
  const change = (expectedSubject: string, locale: string) =>
    page.request.post(origin + '/api/user/profile', {
      headers: { origin },
      data: { action: 'set-interface-locale', expectedSubject, locale },
    })
  expect((await change(actorScope[1].accountId, 'en')).status()).toBe(403)
  expect((await change(actorScope[0].accountId, 'ja')).status()).toBe(400)
  const created = await page.request.post(origin + '/api/repository/', {
    headers: { origin },
    data: { ownerId: actorScope[0].accountId, name: 'Locale repository' },
  })
  expect(created.ok()).toBe(true)
  const { repository } = await created.json()
  const original =
    origin +
    '/repositories/' +
    encodeURIComponent(actorScope[0].accountId) +
    '/' +
    repository.id +
    '/content/branches?branch=main'
  await page.goto(original)
  await expect(page.getByRole('heading', { name: 'Locale repository', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '搜尋' })).toBeVisible()
  await page.getByRole('button', { name: '帳戶選單' }).click()
  await page.getByRole('menuitem', { name: '介面語言' }).hover()
  await page.getByRole('menuitemradio', { name: 'English' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('button', { name: 'Search' })).toBeVisible()
  expect(page.url()).toBe(original)
  await expect(page.getByRole('button', { name: 'Notification inbox' })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Tools', exact: true })).toHaveCount(0)
  const enFeatures = page.getByRole('group', { name: 'Features' })
  await expect(enFeatures.getByRole('link')).toHaveText([
    'Home',
    'All issues',
    'All repositories',
    'All Projects',
    'All Discussions',
    'Dashboard',
    'Explore',
    'Feed',
  ])
  await enFeatures.getByRole('button', { name: 'Finance', exact: true }).click()
  await expect(enFeatures.locator('[data-sidebar="menu-sub-button"]')).toHaveText([
    'All issues',
    'All repositories',
    'All Projects',
    'All Discussions',
    'Explore',
    'Feed',
    'Ledger',
    'Applications',
    'Approvals',
    'Reconciliation',
    'Budget',
  ])
  await enFeatures.getByRole('button', { name: 'Finance', exact: true }).click()
  await expect(
    page.getByRole('navigation', { name: 'Repository', exact: true }).getByRole('link'),
  ).toContainText([
    'Content',
    'Issues',
    'Pull requests',
    'Discussions',
    'Actions',
    'Projects',
    'Wiki',
    'Insights',
    'Security',
  ])
  const device = await browser.newContext({ locale: 'zh-TW' })
  try {
    await scopeBrowserContext(device, origin, scope)
    const second = await device.newPage()
    await openScopedPage(second, origin, actorScope[0])
    await expect(second.locator('html')).toHaveAttribute('lang', 'en')
    await expect(second.getByRole('button', { name: 'Search' })).toBeVisible()
  } finally {
    await device.close()
  }
  await page.getByRole('link', { name: 'Browse data', exact: true }).click()
  // New repositories have an unborn main branch, not an existing empty commit.
  await expect(page).toHaveURL(original.replace('/content/branches?', '/content/documents?'))
  await expect(
    page.getByText(
      'This repository has no commits. Add data to create the first commit on main. Existing Files and Wiki are unaffected.',
      { exact: true },
    ),
  ).toBeVisible()
  await page.goto(original)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Locale repository', exact: true })).toBeVisible()
  expect(page.url()).toBe(original)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('button', { name: 'Search' })).toBeVisible()
  await page.getByRole('button', { name: 'Account menu' }).click()
  await page.getByRole('menuitem', { name: 'Interface language' }).hover()
  await expect(page.getByRole('menuitemradio', { name: 'English' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await page.getByRole('menuitemradio', { name: '繁體中文' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW')
  await expect(page.getByRole('button', { name: '搜尋' })).toBeVisible()
  await page.getByRole('button', { name: '切換側欄' }).click()
  const drawer = page.getByRole('dialog', { name: '側欄' })
  await expect(drawer.getByRole('group', { name: '功能' }).getByRole('link')).toHaveText([
    '首頁',
    '所有議題',
    '所有儲存庫',
    '所有專案',
    '所有討論',
    '儀表板',
    '探索',
    '動態',
  ])
  await expect(drawer.getByRole('group', { name: '工具', exact: true })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(drawer).toBeHidden()
  await expect(page.getByRole('button', { name: '通知收件匣' })).toBeVisible()
  expect(page.url()).toBe(original)
  await page.getByRole('link', { name: '瀏覽資料', exact: true }).click()
  await expect(page).toHaveURL(original.replace('/content/branches?', '/content/documents?'))
  await expect(
    page.getByText(
      '此儲存庫尚無提交。新增資料即可在 main 建立首次提交；既有 Files 與 Wiki 不受影響。',
      { exact: true },
    ),
  ).toBeVisible()
})
