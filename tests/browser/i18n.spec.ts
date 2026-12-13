import { expect } from '@playwright/test'
import { openScopedPage, scopedTest as test } from '../support/browser-firebase.ts'

test('interface language persists across reload without changing the resource route', async ({
  page,
  baseURL,
  actorScope,
}) => {
  const origin = new URL(baseURL!).origin
  await openScopedPage(page, origin, actorScope[0]!)
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW')
  await expect(page.getByRole('button', { name: '搜尋工作區' })).toBeVisible()
  const created = await page.request.post(origin + '/api/repository/', {
    headers: { origin },
    data: { ownerId: actorScope[0]!.accountId, name: 'Locale repository' },
  })
  expect(created.ok()).toBe(true)
  const { repository } = await created.json()
  const original =
    origin +
    '/repositories/' +
    encodeURIComponent(actorScope[0]!.accountId) +
    '/' +
    repository.id +
    '/content/branches?branch=main'
  await page.goto(original)
  await expect(page.getByRole('heading', { name: 'Locale repository', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '搜尋工作區' })).toBeVisible()
  await page.getByRole('button', { name: 'Account menu' }).click()
  await page.getByRole('menuitem', { name: '介面語言' }).hover()
  await page.getByRole('menuitemradio', { name: 'English' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('button', { name: 'Search workspace' })).toBeVisible()
  expect(page.url()).toBe(original)
  await page.getByRole('link', { name: 'Browse data', exact: true }).click()
  await expect(page.getByText('This version has no data documents.', { exact: true })).toBeVisible()
  await page.goto(original)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Locale repository', exact: true })).toBeVisible()
  expect(page.url()).toBe(original)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('button', { name: 'Search workspace' })).toBeVisible()
  await page.getByRole('button', { name: 'Account menu' }).click()
  await page.getByRole('menuitem', { name: 'Interface language' }).hover()
  await expect(page.getByRole('menuitemradio', { name: 'English' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await page.getByRole('menuitemradio', { name: '繁體中文' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW')
  await expect(page.getByRole('button', { name: '搜尋工作區' })).toBeVisible()
  expect(page.url()).toBe(original)
  await page.getByRole('link', { name: 'Browse data', exact: true }).click()
  await expect(page.getByText('此版本沒有資料文件。', { exact: true })).toBeVisible()
})
