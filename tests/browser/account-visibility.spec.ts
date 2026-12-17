import { loginThroughWorkspace } from '../support/browser-firebase.ts'
import { expect, test } from '@playwright/test'
import { appOrigin } from '../../mocks/line/simulator/ports.ts'

test('企業與組織可見性獨立公開及撤銷', async ({ page, browser, baseURL }) => {
  test.setTimeout(100000)
  await loginThroughWorkspace(page, appOrigin)
  const organizationId = 'organization:' + crypto.randomUUID()
  const guest = await browser.newContext({ baseURL, locale: 'zh-TW' })
  try {
    const reader = await guest.newPage()
    for (const [kind, label] of [
      ['organization', '組織'],
      ['enterprise', '企業'],
    ] as const) {
      const accountId =
        kind === 'organization' ? organizationId : 'enterprise:' + crypto.randomUUID()
      const name = label + crypto.randomUUID()
      const created = await page.request.post('/api/account/manage-owners', {
        headers: { origin: appOrigin },
        data: {
          action: 'create',
          accountId,
          name,
          ...(kind === 'enterprise' && { organizationId }),
        },
      })
      expect(created.ok()).toBe(true)
      const path = '/' + kind + 's/' + accountId
      await page.goto(
        path + '?' + new URLSearchParams({ workspace: accountId, section: 'settings' }),
      )
      const toggle = page.getByRole('switch', { name: label + '可見性' })
      await expect(toggle).not.toBeChecked()
      await toggle.click()
      await expect(toggle).toBeChecked()
      let publicPath = path
      if (kind === 'enterprise') {
        const slug = 'company-' + crypto.randomUUID()
        await page.getByText('自訂網址', { exact: true }).click()
        await page.getByRole('textbox', { name: '網址代稱' }).fill(slug)
        await page.getByRole('button', { name: '儲存網址' }).click()
        publicPath = '/enterprises/' + slug
        await expect(page.getByRole('link', { name: publicPath })).toBeVisible()
      }
      await reader.goto(publicPath)
      await expect(reader.getByRole('heading', { name })).toBeVisible({ timeout: 15000 })
      await expect(reader.getByRole('switch')).toHaveCount(0)
      await toggle.click()
      await expect(toggle).not.toBeChecked()
      await reader.reload()
      await expect(reader.getByRole('alert').filter({ hasText: /帳戶|帳號/ })).toBeVisible()
      await expect(reader.getByRole('heading', { name })).toHaveCount(0)
    }
  } finally {
    await guest.close()
  }
})
