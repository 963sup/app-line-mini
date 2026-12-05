import { loginWithLine, readAccountId } from '../support/browser-firebase.ts'
import { mockOwnerToken } from '../../mocks/config/mock-values.ts'
import { expect, test } from '@playwright/test'

test('從帳戶入口開啟 Profile，編輯名稱並在重新載入後保留', async ({ page, baseURL }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  await page.getByRole('button', { name: 'Account menu' }).click()
  await page.getByRole('menuitem', { name: 'Your profile' }).click()
  await expect(page.getByRole('heading', { name: 'Profile', exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: '個人 Repositories' })).toBeVisible()
  const profile = page.getByRole('region', { name: '個人資料' })
  const original = await profile.getByRole('heading', { level: 2 }).innerText()
  try {
    await profile.getByRole('button', { name: '編輯個人資料' }).click()
    await profile.getByLabel('顯示名稱').fill('Profile 驗收')
    await profile.getByRole('button', { name: '儲存' }).click()
    await expect(profile.getByRole('heading', { name: 'Profile 驗收' })).toBeVisible()
    await page.reload()
    await expect(profile.getByRole('heading', { name: 'Profile 驗收' })).toBeVisible()
  } finally {
    await page.request.post('/api/user/profile', {
      headers: { origin: new URL(baseURL!).origin },
      data: { action: 'rename', name: original },
    })
  }
})

test('登入者追蹤其他使用者，重載後從雙方清單定位並取消', async ({ page, request, baseURL }) => {
  const login = await loginWithLine(request, new URL(baseURL!).origin, mockOwnerToken)
  const target = { id: login, name: 'Local owner' }
  await page.goto('/')
  await page.getByRole('button', { name: '使用 LINE 登入', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Account menu' })).toBeVisible()
  const actor = { id: await readAccountId(page.request, new URL(baseURL!).origin), name: 'Local developer' }
  expect(actor.id).not.toBe(target.id)
  await page.goto('/?' + new URLSearchParams({ view: 'profile', profile: target.id }))
  const profile = page.getByRole('region', { name: '公開個人檔案' })
  await expect(profile.getByRole('heading', { name: target.name, exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '編輯個人資料' })).toHaveCount(0)
  await profile.getByRole('button', { name: '追蹤', exact: true }).click()
  await expect(profile.getByRole('button', { name: '取消追蹤' })).toBeVisible()
  await page.reload()
  await profile.getByRole('link', { name: 'Followers', exact: true }).click()
  await profile.getByRole('link', { name: actor.name, exact: true }).click()
  await profile.getByRole('link', { name: 'Following', exact: true }).click()
  await profile.getByRole('link', { name: target.name, exact: true }).click()
  await profile.getByRole('button', { name: '取消追蹤' }).click()
  await expect(profile.getByRole('button', { name: '追蹤', exact: true })).toBeVisible()
  await profile.getByRole('link', { name: 'Followers', exact: true }).click()
  await expect(profile.getByRole('link', { name: actor.name, exact: true })).toHaveCount(0)
})
