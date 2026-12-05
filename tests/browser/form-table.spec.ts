import { expect, test } from '@playwright/test'
import { fixtureOrigin } from '../../mocks/line/simulator/ports.ts'

test('原生 Form 提交 Command，原生 Table 顯示已授權 Query 的資料', async ({ page }) => {
  await page.goto(fixtureOrigin + '/notes')
  await page.getByRole('button', { name: '使用 LINE 登入' }).click()
  await expect(page.getByRole('table', { name: '我的記事' })).toContainText('尚無資料')
  await page.goto(fixtureOrigin + '/notes/new')
  const title = page.getByRole('textbox', { name: '標題' })
  await page.getByRole('button', { name: '確認送出' }).click()
  await expect(title).toBeFocused()
  expect((await page.request.post(fixtureOrigin + '/api/fixture/add-note', {
    headers: { origin: fixtureOrigin }, data: { title: '  ' },
  })).status()).toBe(400)
  await title.fill('會議摘要')
  await page.getByRole('button', { name: '確認送出' }).click()
  await expect(page.getByRole('status')).toHaveText('ok')
  await page.goto(fixtureOrigin + '/notes')
  const table = page.getByRole('table', { name: '我的記事' })
  await expect(table.getByRole('columnheader', { name: '標題' })).toBeVisible()
  await expect(table.getByRole('cell', { name: '會議摘要' })).toBeVisible()
})
