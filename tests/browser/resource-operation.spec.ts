import { loginWithLine } from '../support/browser-firebase.ts'
import { expect, test } from '@playwright/test'
import { mockOwnerToken } from '../../mocks/config/mock-values.ts'
import { fixtureOrigin } from '../../mocks/line/simulator/ports.ts'

test('資源頁讀取資料，明確送出後重新讀取；錯庫與舊版本不會改寫資源', async ({ page, request }) => {
  const command = (repo: string, version: number) => page.request.post(fixtureOrigin + '/api/fixture/close-issue', {
    headers: { origin: fixtureOrigin }, data: { repo, issue: 'i1', version },
  })
  expect((await command('r1', 1)).status()).toBe(401)
  const headers = { origin: fixtureOrigin }
  await loginWithLine(request, fixtureOrigin, mockOwnerToken)
  for (const operation of ['read-issue', 'close-issue']) {
    expect((await request.post(fixtureOrigin + '/api/fixture/' + operation, {
      headers, data: { repo: 'r1', issue: 'i1', version: 1 },
    })).status()).toBe(403)
  }
  await page.goto(fixtureOrigin + '/repos/r1/issues/i1')
  await page.getByRole('button', { name: '使用 LINE 登入' }).click()
  await expect(page.getByRole('heading', { name: 'i1 · open · v1' })).toBeVisible()
  expect((await command('other', 1)).status()).toBe(404)
  expect((await command('r1', 0)).status()).toBe(409)
  await page.getByRole('button', { name: '確認送出' }).click()
  await expect(page.getByRole('heading', { name: 'i1 · closed · v2' })).toBeVisible()
  expect((await command('r1', 1)).status()).toBe(409)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'i1 · closed · v2' })).toBeVisible()
  await page.getByRole('button', { name: '登出', exact: true }).click()
  await expect(page.getByRole('button', { name: '重新登入', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'i1 · closed · v2' })).toHaveCount(0)

})
