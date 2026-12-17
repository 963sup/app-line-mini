import { expect, test } from '@playwright/test'
import { loginOnCurrentPage } from '../support/browser-firebase.ts'

test('local workspace selector respects opt-in and resolves actual attendance targets', async ({
  page,
}) => {
  test.setTimeout(90000)
  await page.goto('/')
  const picker = page.getByLabel('本機模擬的 LINE 使用者')
  await expect(picker).toBeVisible()
  if (process.env.VITE_MOCK_WORKSPACE !== '1') {
    await expect(picker.locator('option')).toHaveCount(2)
    return
  }
  await expect(picker.locator('option')).toHaveCount(13)
  await loginOnCurrentPage(page, 'Demo multi organization')
  await page.goto('/quick/participation?action=check-in')
  await expect(page.getByRole('button', { name: /^operations · organization:/ })).toHaveCount(2)
})

if (process.env.VITE_MOCK_WORKSPACE === '1') {
  test('unregistered guest enters onboarding without an account', async ({ page }) => {
    await page.goto('/')
    await page.getByLabel('本機模擬的 LINE 使用者').selectOption({ label: 'Demo guest' })
    await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
    await expect(page.getByText(/請在 LINE 官方帳號的私聊輸入/)).toBeVisible()
  })
  test('external admin cannot use attendance shortcut', async ({ page }) => {
    await page.goto('/')
    await loginOnCurrentPage(page, 'Demo external admin')
    await page.goto('/quick/participation?action=check-in')
    await expect(page.getByText('目前沒有符合資格的作業。', { exact: true })).toBeVisible()
  })
}
