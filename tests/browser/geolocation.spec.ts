import { expect } from '@playwright/test'
import { openScopedPage, scopedTest as test } from '../support/browser-firebase.ts'

test.use({
  permissions: ['geolocation'],
  geolocation: { latitude: 25.033, longitude: 121.5654, accuracy: 20 },
})

test(
  '從 Tools 開啟定位並取得裝置座標',
  { tag: '@isolated' },
  async ({ page, baseURL, actorScope }) => {
    await openScopedPage(page, baseURL!, actorScope[0]!)
    await page
      .getByRole('group', { name: 'Tools', exact: true })
      .getByRole('link', { name: '業務工具', exact: true })
      .click()
    await page
      .getByRole('region', { name: '裝置定位', exact: true })
      .getByRole('link', { name: '裝置定位', exact: true })
      .click()
    await expect(page.getByRole('heading', { name: '定位', exact: true })).toBeVisible()
    const status = page.getByRole('status', { name: '定位結果' })
    await expect(status).toBeEmpty()
    await page.getByRole('button', { name: '取得目前位置' }).click()
    await expect(status).toContainText('25.033000°')
    await expect(status).toContainText('121.565400°')
    await expect(status).toContainText('20 公尺')
  },
)
