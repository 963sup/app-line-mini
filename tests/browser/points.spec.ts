import { loginThroughWorkspace } from '../support/browser-firebase.ts'
import { expect, test } from '@playwright/test'
import { appOrigin } from '../../mocks/line/simulator/ports.ts'

test('Points 正式頁面建立計畫、發放、扣除、沖銷及重新讀取', async ({ page }) => {
  test.slow()
  await loginThroughWorkspace(page, appOrigin)
  const organization = 'organization:' + crypto.randomUUID()
  const enterprise = 'enterprise:' + crypto.randomUUID()
  const response = await page.request.post('/api/account/manage-owners', {
    headers: { origin: appOrigin },
    data: { action: 'create', accountId: organization, name: '積分測試組織' },
  })
  expect(response.status()).toBe(200)
  const issuer = await page.request.post('/api/account/manage-owners', {
    headers: { origin: appOrigin },
    data: {
      action: 'create',
      accountId: enterprise,
      organizationId: organization,
      name: '積分測試企業',
    },
  })
  expect(issuer.status()).toBe(200)
  await page.goto('/points?' + new URLSearchParams({ workspace: enterprise }))
  await expect(page.getByText('此企業尚未啟用積分計畫。')).toBeVisible()
  await page.getByLabel('計畫名稱').fill('獎勵積分')
  await page.getByRole('button', { name: '建立積分計畫', exact: true }).click()
  await expect(page.getByText('獎勵積分 · 可用積分')).toBeVisible()
  const adjust = async (action: 'grant' | 'deduct', amount: string, reason: string) => {
    await page.getByRole('combobox', { name: '操作', exact: true }).selectOption(action)
    await page.getByLabel('點數').fill(amount)
    await page.getByLabel('原因').fill(reason)
    await page.getByRole('button', { name: '提交積分異動' }).click()
    await expect(page.getByText(reason, { exact: true })).toBeVisible()
  }
  await page.getByLabel('發放來源').selectOption(organization)
  await page.getByRole('button', { name: '啟用發放授權' }).click()
  await expect(page.getByText('組織發放授權：已啟用')).toBeVisible()
  await adjust('grant', '100', '瀏覽器發點')
  await page.getByLabel('發放來源').selectOption('')
  await adjust('deduct', '30', '瀏覽器扣點')
  await expect(page.getByText('70', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('70', { exact: true })).toBeVisible()
  await page
    .getByRole('listitem')
    .filter({ hasText: '瀏覽器扣點' })
    .getByRole('button', { name: '沖銷', exact: true })
    .click()
  await page.getByLabel('原因').fill('瀏覽器沖銷')
  await page.getByRole('button', { name: '確認沖銷' }).click()
  await expect(page.getByText('瀏覽器沖銷', { exact: true })).toBeVisible()
  await expect(page.getByText('100', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('100', { exact: true })).toBeVisible()
  await expect(page.getByText('瀏覽器發點', { exact: true })).toBeVisible()
  await expect(page.getByText('瀏覽器扣點', { exact: true })).toBeVisible()
})
